import { User, IUser } from '../models/user.model';

export const userRepository = {

  findById: (id: string): Promise<IUser | null> =>
    User.findById(id),

  findByEmail: (email: string): Promise<IUser | null> =>
    User.findOne({ email: email.toLowerCase().trim() }),

  create: (data: Pick<IUser, 'email' | 'password' | 'displayName'>): Promise<IUser> =>
    User.create(data),

  existsByEmail: async (email: string): Promise<boolean> => {
    const count = await User.countDocuments({
      email: email.toLowerCase().trim(),
    });
    return count > 0;
  },

};