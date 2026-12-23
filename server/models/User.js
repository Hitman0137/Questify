import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username must be at most 30 characters'],
      match: [/^[A-Za-z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'],
    },
    displayName: {
      type: String,
      trim: true,
      maxlength: [30, 'Display name must be at most 30 characters'],
      default: '',
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    xp: {
      type: Number,
      default: 0,
      min: 0,
    },
    level: {
      type: Number,
      default: 1,
      min: 1,
    },
    streak: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastActiveDate: {
      type: Date,
      default: null,
    },
    trophies: {
      type: [String],
      default: [],
    },
    dailyXp: {
      day: {
        type: String,
        default: '',
      },
      xp: {
        type: Number,
        default: 0,
        min: 0,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ xp: -1 });

/**
 * Return a safe public representation of the user without passwordHash or isActive.
 */
userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    username: this.username,
    displayName: this.displayName || '',
    email: this.email,
    role: this.role,
    xp: this.xp,
    level: this.level,
    streak: this.streak,
    lastActiveDate: this.lastActiveDate,
    trophies: this.trophies,
    createdAt: this.createdAt,
  };
};

const User = mongoose.model('User', userSchema);

export default User;
