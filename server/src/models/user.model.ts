import mongoose, { Schema, Document } from "mongoose";

export interface IUser extends Document {
  email: string;
  name: string;
  picture?: string;
  googleId?: string;
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
    },

    name: {
      type: String,
      required: true,
    },

    picture: String,

    googleId: String,
  },
  {
    timestamps: true,
  }
);

export default mongoose.model<IUser>("User", UserSchema);