import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';
import * as z from 'zod';
import { today } from './assistant.ts';
import {
  type AgentResult,
  type CallModel,
  type Limits,
  runAgent,
  type Tool,
  type ToolCall,
  type TraceEvent,
} from './loop.ts';
import { belt, modeOf } from './runtime.ts';
import type { Booking, Guest, TravelmateApi } from './tools.ts';

// Books a trip of several stops. The plan and the progress live in one JSON file, written
// after every step and around every write, so a new process can go on where the last one
// died. Whether a step is done is read back from the API, never taken from the model.

const date = z.iso.date();

export const PlannedStep = z.strictObject({
  title: z.string().min(1),
  doneWhen: z.strictObject({
    type: z.literal('booking_confirmed'),
    city: z.string().min(1),
    checkIn: date,
    checkOut: date,
    maxPricePerNight: z.number().int().positive(),
  }),
});
export type PlannedStep = z.infer<typeof PlannedStep>;

const PendingWrite = z.strictObject({
  idempotencyKey: z.string(),
  hotelId: z.string(),
  checkIn: date,
  checkOut: date,
});

const Step = PlannedStep.extend({
  id: z.string(),
  status: z.enum(['todo', 'done', 'failed']),
  attempts: z.number().int(),
  /** Saved before the booking is sent, removed once its outcome is saved. */
  pending: PendingWrite.optional(),
  bookingId: z.string().optional(),
  hotel: z.string().optional(),
  totalPrice: z.number().optional(),
  problem: z.string().optional(),
});
export type Step = z.infer<typeof Step>;

export const State = z.strictObject({
  version: z.literal(1),
  runId: z.string(),
  goal: z.string(),
  guest: z.strictObject({ name: z.string(), email: z.string() }),
  /** Set by the person, not by the model. Checked in code before every booking. */
  maxTotal: z.number().int().positive(),
  status: z.enum(['awaiting_approval', 'running', 'done', 'needs_human']),
  problem: z.string().optional(),
  replans: z.number().int(),
  steps: z.array(Step),
  usage: z.strictObject({
    turns: z.number(),
    tokens: z.number(),
    costUsd: z.number(),
  }),
  updatedAt: z.string(),
});
export type State = z.infer<typeof State>;

/** Written to a second file and renamed, so a crash never leaves half a file. */
export function saveState(file: string, state: State): void {
  state.updatedAt = new Date().toISOString();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(`${file}.tmp`, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

export function loadState(file: string): State {
  if (!existsSync(file)) throw new Error(`Không có file trạng thái ${file}`);
  return State.parse(JSON.parse(readFileSync(file, 'utf8')));
}

const nightsOf = ({ checkIn, checkOut }: PlannedStep['doneWhen']) =>
  (Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000;

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

const spentOn = (steps: Step[]) =>
  steps.reduce((sum, step) => sum + (step.totalPrice ?? 0), 0);

/** What is wrong with a proposed plan, or null. `spent` is money already booked. */
export function planProblem(
  steps: PlannedStep[],
  maxTotal: number,
  spent = 0,
): string | null {
  if (steps.length === 0 || steps.length > 8)
    return 'kế hoạch cần 1 đến 8 bước';
  for (const { title, doneWhen } of steps) {
    if (nightsOf(doneWhen) < 1)
      return `bước "${title}": checkOut phải sau checkIn ít nhất một ngày`;
    if (doneWhen.checkIn < today())
      return `bước "${title}": checkIn đã qua, hôm nay là ${today()}`;
  }
  const worst = steps.reduce(
    (sum, { doneWhen }) => sum + nightsOf(doneWhen) * doneWhen.maxPricePerNight,
    spent,
  );
  return worst > maxTotal
    ? `nếu bước nào cũng dùng hết giá trần thì tốn ${worst} VND, vượt ngân sách ${maxTotal} VND`
    : null;
}

/** Why this booking does not complete the step, or null. */
export function stepProblem(
  { doneWhen }: PlannedStep,
  booking: Booking | null,
  guest: Guest,
): string | null {
  if (!booking) return 'chưa có booking nào cho bước này';
  if (booking.status !== 'CONFIRMED')
    return `${booking.id} đang ở trạng thái ${booking.status}`;
  if (booking.guestEmail !== guest.email.toLowerCase())
    return `${booking.id} là của khách khác`;
  if (plain(booking.hotel.city) !== plain(doneWhen.city))
    return `${booking.id} ở ${booking.hotel.city}, không phải ${doneWhen.city}`;
  if (
    booking.checkIn !== doneWhen.checkIn ||
    booking.checkOut !== doneWhen.checkOut
  )
    return `${booking.id} sai ngày: ${booking.checkIn} đến ${booking.checkOut}`;
  if (booking.pricePerNight > doneWhen.maxPricePerNight)
    return `${booking.id} giá ${booking.pricePerNight} vượt giá trần ${doneWhen.maxPricePerNight}`;
  return null;
}

export interface PlanDeps {
  callModel: CallModel;
  tools: Tool[];
  api: TravelmateApi;
  trace?: (event: TraceEvent) => void;
  limits?: Partial<Limits>;
  /** Whether a person agreed to the plan as it is in the file now. */
  approved?: boolean;
  /** Called at named moments. The evidence script kills the process here. */
  at?: (moment: string) => void;
}

/** Asks the model for steps through a tool, so a bad plan comes back with what to fix. */
async function propose(
  deps: PlanDeps,
  prompt: string,
  check: (steps: PlannedStep[]) => string | null,
): Promise<{ steps?: PlannedStep[]; blocked?: string; run: AgentResult }> {
  let steps: PlannedStep[] | undefined;
  let blocked: string | undefined;
  const Plan = z.strictObject({ steps: z.array(PlannedStep) });
  const run = await runAgent({
    system: `Bạn lập kế hoạch đặt khách sạn cho TravelMate. Hôm nay là ${today()}. Bạn chỉ lập kế hoạch, chưa đặt gì.
- Mỗi chặng lưu trú là một bước. doneWhen là điều kiện để code kiểm tra bước đó đã xong.
- Tra giá thật bằng search_hotels rồi mới đặt giá trần cho từng bước. Giá trần nhân số đêm, cộng mọi bước, không được vượt ngân sách.
- Nộp bằng submit_plan. Nếu yêu cầu không thể làm được trong ngân sách thì gọi report_blocked, không tự đổi thành phố, ngày hay ngân sách.
- Nộp xong thì trả lời một câu ngắn.`,
    prompt,
    callModel: deps.callModel,
    limits: { ...modeOf('plan').limits, ...deps.limits },
    trace: deps.trace,
    tools: belt('plan', [
      ...deps.tools,
      {
        name: 'submit_plan',
        description: 'Nộp danh sách bước theo thứ tự thời gian.',
        inputSchema: z.toJSONSchema(Plan),
        readOnly: true, // it only fills a variable here
        async run(input) {
          const parsed = Plan.safeParse(input);
          const problem = parsed.success
            ? check(parsed.data.steps)
            : z.prettifyError(parsed.error);
          if (problem) return { isError: true, content: problem };
          steps = parsed.data?.steps;
          return { isError: false, content: 'Đã nhận kế hoạch.' };
        },
      },
      reportBlocked((reason) => (blocked = reason)),
    ]),
    gate: () =>
      steps || blocked ? null : 'chưa gọi submit_plan hoặc report_blocked',
  });
  return { steps, blocked: steps ? undefined : blocked, run };
}

function reportBlocked(onReport: (reason: string) => void): Tool {
  return {
    name: 'report_blocked',
    description:
      'Báo rằng việc này không làm được theo đúng điều kiện đã cho, kèm lý do và số liệu đã tra.',
    inputSchema: {
      type: 'object',
      properties: { reason: { type: 'string' } },
      required: ['reason'],
      additionalProperties: false,
    },
    readOnly: true,
    async run({ reason }) {
      if (typeof reason !== 'string' || !reason)
        return { isError: true, content: 'Thiếu reason' };
      onReport(reason);
      return { isError: false, content: 'Đã ghi nhận.' };
    },
  };
}

function addUsage(state: State, run: AgentResult) {
  state.usage.turns += run.turns;
  state.usage.tokens += run.tokens;
  state.usage.costUsd += run.costUsd;
}

const withIds = (steps: PlannedStep[], from = 1): Step[] =>
  steps.map((step, i) => ({
    ...step,
    id: `s${from + i}`,
    status: 'todo',
    attempts: 0,
  }));

export async function createPlan(
  input: { runId: string; goal: string; guest: Guest; maxTotal: number },
  deps: PlanDeps,
): Promise<State> {
  const { steps, blocked, run } = await propose(
    deps,
    `Yêu cầu của khách: ${input.goal}\nNgân sách tối đa cho cả chuyến: ${input.maxTotal} VND.`,
    (proposed) => planProblem(proposed, input.maxTotal),
  );
  const state: State = {
    version: 1,
    ...input,
    status: steps ? 'awaiting_approval' : 'needs_human',
    replans: 0,
    steps: withIds(steps ?? []),
    usage: { turns: 0, tokens: 0, costUsd: 0 },
    updatedAt: '',
  };
  if (!steps)
    state.problem = blocked ?? `không lập được kế hoạch: ${run.reason}`;
  addUsage(state, run);
  return state;
}

/** Runs what is left of a plan. Safe to call again after a crash at any point. */
export async function executePlan(
  state: State,
  file: string,
  deps: PlanDeps,
): Promise<State> {
  const { api, trace = () => {}, at = () => {} } = deps;
  const save = () => saveState(file, state);
  const needsHuman = (problem: string) => {
    state.status = 'needs_human';
    state.problem = problem;
    save();
    trace({ event: 'plan_stop', status: state.status, problem });
    return state;
  };

  /** The write itself: intent on disk, then the booking, then the outcome on disk. */
  async function book(step: Step, write: NonNullable<Step['pending']>) {
    step.pending = write;
    save();
    at(`${step.id}:before_write`);
    const { idempotencyKey, ...stay } = write;
    // A timeout throws and leaves `pending` in place: the outcome is not known yet.
    const response = await api.createBooking(
      { ...stay, guestName: state.guest.name, guestEmail: state.guest.email },
      idempotencyKey,
    );
    const content = await response.text();
    at(`${step.id}:after_write`);
    if (response.status >= 500) throw new Error(`HTTP ${response.status}`);
    delete step.pending;
    if (response.ok) {
      const booking = JSON.parse(content) as Booking;
      step.bookingId = booking.id;
      step.hotel = `${booking.hotel.name} (${booking.hotel.id})`;
      step.totalPrice = booking.totalPrice;
    }
    save();
    return { isError: !response.ok, content };
  }

  const check = async (step: Step) =>
    stepProblem(
      step,
      step.bookingId ? await api.booking(step.bookingId) : null,
      state.guest,
    );

  /** The person approved the plan; this checks each booking against it. */
  async function withinPlan(step: Step, call: ToolCall) {
    const { doneWhen } = step;
    const deny = (reason: string) => ({ approved: false, reason });
    if (call.name !== 'create_booking') return deny('không có trong kế hoạch');
    if (step.bookingId) return deny(`bước này đã có ${step.bookingId}`);
    const { hotelId, checkIn, checkOut } = call.input;
    // Sent but never answered: only the very same booking may be sent again.
    if (step.pending && step.pending.hotelId !== hotelId)
      return deny(
        `lần đặt ${step.pending.hotelId} chưa rõ kết quả, chỉ được gửi lại đúng lần đặt đó`,
      );
    if (checkIn !== doneWhen.checkIn || checkOut !== doneWhen.checkOut)
      return deny(
        `kế hoạch là ${doneWhen.checkIn} đến ${doneWhen.checkOut}, không phải ngày này`,
      );
    const hotel = await api.hotel(String(hotelId));
    if (!hotel) return deny(`không có khách sạn ${String(hotelId)}`);
    if (plain(hotel.city) !== plain(doneWhen.city))
      return deny(`${hotel.id} không ở ${doneWhen.city}`);
    if (hotel.pricePerNight > doneWhen.maxPricePerNight)
      return deny(
        `${hotel.id} giá ${hotel.pricePerNight}, vượt giá trần ${doneWhen.maxPricePerNight} của bước này`,
      );
    const total =
      spentOn(state.steps) + hotel.pricePerNight * nightsOf(doneWhen);
    if (total > state.maxTotal)
      return deny(`tổng chi sẽ là ${total}, vượt ngân sách ${state.maxTotal}`);
    return { approved: true };
  }

  async function work(step: Step): Promise<string | null> {
    let blocked: string | undefined;
    const { doneWhen } = step;
    const done = state.steps.filter((s) => s.status === 'done');
    step.attempts += 1;
    save();
    const run = await runAgent({
      runId: `${state.runId}:${step.id}`,
      system: `Bạn thực hiện đúng một bước trong kế hoạch đặt khách sạn đã được khách duyệt. Hôm nay là ${today()}.
- Tìm khách sạn hợp điều kiện của bước, chọn cái hợp ý khách nhất rồi đặt một lần.
- Không có khách sạn nào hợp điều kiện thì gọi report_blocked kèm số liệu, không đặt chỗ khác thay thế.
- Xong thì trả lời một câu: khách sạn, mã booking, tổng tiền.`,
      // Only what this step needs. The rest of the run stays in the file.
      prompt: [
        `Mục tiêu chung: ${state.goal}`,
        `Đã xong: ${done.map((s) => `${s.title}: ${s.hotel}, ${s.bookingId}`).join('; ') || 'chưa có bước nào'}`,
        `Bước cần làm (${step.id}): ${step.title}`,
        `Điều kiện: ở ${doneWhen.city}, ${doneWhen.checkIn} đến ${doneWhen.checkOut}, tối đa ${doneWhen.maxPricePerNight} VND mỗi đêm.`,
      ].join('\n'),
      callModel: deps.callModel,
      limits: { ...modeOf('execute').limits, ...deps.limits },
      trace: (event) => trace({ step: step.id, ...event }),
      idempotencyKey: () => `${state.runId}:${step.id}`,
      approve: (call) => withinPlan(step, call),
      tools: belt('execute', [
        ...deps.tools.map((tool): Tool =>
          tool.name === 'create_booking'
            ? {
                ...tool,
                run: (input, { idempotencyKey }) =>
                  book(step, {
                    idempotencyKey,
                    hotelId: String(input.hotelId),
                    checkIn: String(input.checkIn),
                    checkOut: String(input.checkOut),
                  }),
              }
            : tool,
        ),
        reportBlocked((reason) => (blocked = reason)),
      ]),
      gate: async () => (blocked ? null : check(step)),
    });
    addUsage(state, run);
    const problem = await check(step);
    if (!problem) return null;
    return (
      blocked ??
      `${run.reason}${run.detail ? `: ${run.detail}` : ''}; ${problem}`
    );
  }

  /** One new try with other price caps. Cities, dates and the budget stay the person's. */
  async function replan(failed: Step): Promise<string | null> {
    const kept = state.steps.filter((s) => s.status === 'done');
    const left = state.steps.filter((s) => s.status !== 'done');
    const spent = spentOn(kept);
    const stay = ({ doneWhen: d }: PlannedStep) =>
      `${plain(d.city)} ${d.checkIn} ${d.checkOut}`;
    const wanted = left.map(stay).toSorted().join('|');
    const { steps, blocked, run } = await propose(
      deps,
      [
        `Yêu cầu của khách: ${state.goal}`,
        `Ngân sách ${state.maxTotal} VND, đã đặt hết ${spent} VND, còn ${state.maxTotal - spent} VND.`,
        `Bước "${failed.title}" không làm được: ${failed.problem}`,
        `Lập lại các bước còn lại, giữ nguyên thành phố và ngày, chỉ đổi giá trần: ${JSON.stringify(left.map(({ title, doneWhen }) => ({ title, doneWhen })))}`,
      ].join('\n'),
      (proposed) =>
        proposed.map(stay).toSorted().join('|') !== wanted
          ? 'phải giữ đúng các thành phố và ngày của những bước còn lại'
          : planProblem(proposed, state.maxTotal, spent),
    );
    addUsage(state, run);
    if (!steps) return blocked ?? run.reason;
    state.replans += 1;
    state.steps = [...kept, ...withIds(steps, state.steps.length + 1)];
    save();
    trace({ event: 'replanned', because: failed.problem, steps });
    // The person agreed to the old caps. A higher one is theirs to decide, even when the
    // whole trip still fits the budget.
    const raised = steps.flatMap((step) => {
      const before = left.find((old) => stay(old) === stay(step))!.doneWhen;
      const { maxPricePerNight: now, city } = step.doneWhen;
      return now > before.maxPricePerNight
        ? [`${city}: giá trần ${before.maxPricePerNight} → ${now} VND mỗi đêm`]
        : [];
    });
    if (raised.length > 0) {
      state.status = 'awaiting_approval';
      state.problem = `cần duyệt lại vì ${failed.problem}. Thay đổi: ${raised.join('; ')}`;
      save();
      trace({
        event: 'plan_stop',
        status: state.status,
        problem: state.problem,
      });
    }
    return null;
  }

  // No way from planning to booking but through a person, and no steps is not "all done".
  if (state.status === 'awaiting_approval' && !deps.approved) return state;
  if (state.steps.length === 0)
    return needsHuman(state.problem ?? 'kế hoạch không có bước nào');

  state.status = 'running';
  delete state.problem;
  save();

  // What a dead process left behind comes first, without asking the model.
  for (const step of state.steps) {
    if (step.pending) {
      trace({ event: 'resume_pending', step: step.id, ...step.pending });
      await book(step, step.pending);
    }
    if (step.bookingId) {
      const problem = await check(step);
      trace({
        event: 'recheck',
        step: step.id,
        bookingId: step.bookingId,
        problem,
      });
      if (problem) return needsHuman(`bước ${step.id}: ${problem}`);
      step.status = 'done';
      save();
    }
  }

  for (;;) {
    const step = state.steps.find(({ status }) => status !== 'done');
    if (!step) break;
    trace({ event: 'step_start', step: step.id, title: step.title });
    const problem = await work(step);
    step.status = problem ? 'failed' : 'done';
    step.problem = problem ?? undefined;
    save();
    trace({
      event: 'step_end',
      step: step.id,
      status: step.status,
      bookingId: step.bookingId,
      problem,
    });
    at(`${step.id}:after_step`);
    if (!problem) continue;
    // A booking that exists but is wrong cannot be fixed by planning again.
    if (step.bookingId || state.replans >= 1) {
      return needsHuman(`bước ${step.id}: ${problem}`);
    }
    const stuck = await replan(step);
    if (stuck) return needsHuman(`bước ${step.id}: ${problem}. ${stuck}`);
    if (state.status !== 'running') return state;
  }
  state.status = 'done';
  save();
  trace({ event: 'plan_stop', status: 'done', spent: spentOn(state.steps) });
  return state;
}
