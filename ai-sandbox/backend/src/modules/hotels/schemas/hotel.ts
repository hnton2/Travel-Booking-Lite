import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
@Schema({ versionKey: false })
export class Hotel {
  @Prop({ required: true, unique: true }) id!: string;
  @Prop({ required: true }) name!: string;
  @Prop({ required: true, index: true }) city!: string;
  @Prop({ required: true }) description!: string;
  @Prop({ required: true, min: 1 }) pricePerNight!: number;
  @Prop() rating!: number;
  @Prop() image!: string;
  @Prop([String]) amenities!: string[];
}
export const HotelSchema = SchemaFactory.createForClass(Hotel);
