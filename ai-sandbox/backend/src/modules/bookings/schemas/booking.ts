import { Schema, SchemaFactory, Prop } from "@nestjs/mongoose";
@Schema({ timestamps: true })
export class Booking {
  @Prop({ required: true, unique: true }) key!: string;
  @Prop({ required: true }) hotelId!: string;
  @Prop({ required: true }) guestName!: string;
  @Prop({ required: true }) guestEmail!: string;
  @Prop({ required: true }) checkIn!: string;
  @Prop({ required: true }) checkOut!: string;
  @Prop({ required: true }) nights!: number;
  @Prop({ required: true }) totalPrice!: number;
}
export const BookingSchema = SchemaFactory.createForClass(Booking);
