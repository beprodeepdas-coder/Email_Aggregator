import Profile, { IProfile } from '../models/profile.model';

export const profileRepo = {
  findById: (id: string) =>
    Profile.findById(id),

  findByEmail: (email: string) =>
    Profile.findOne({ email }),

  upsert: (email: string, data: Partial<IProfile>) =>
    Profile.findOneAndUpdate(
      { email },
      { ...data, email },
      { upsert: true, new: true }
    ),

  updateStatus: (id: string, status: IProfile['status']) =>
    Profile.findByIdAndUpdate(id, { status }, { new: true }),
  findAllActive: () =>
  Profile.find({ status: 'active' }),
};