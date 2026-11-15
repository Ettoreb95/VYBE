import mongoose from 'mongoose';

const bootstrapReservationSchema = new mongoose.Schema(
  {
    reservationId: { type: String, required: true, unique: true, index: true, trim: true },
    initiatorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    initiatorDeviceId: { type: String, required: true, trim: true, index: true },
    responderUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    responderDeviceId: { type: String, required: true, trim: true, index: true },
    signedPreKeyId: { type: String, required: true, trim: true },
    oneTimePreKeyId: { type: String, required: true, trim: true },
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: undefined,
      index: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'CONSUMED', 'EXPIRED'],
      default: 'PENDING',
      index: true,
    },
    expiresAt: { type: Date, required: true, index: true },
    consumedAt: { type: Date, default: undefined },
  },
  { timestamps: true },
);

bootstrapReservationSchema.index(
  { initiatorDeviceId: 1, responderDeviceId: 1, status: 1, expiresAt: 1 },
  { name: 'bootstrap_reservation_lookup_idx' },
);

const BootstrapReservation =
  mongoose.models.BootstrapReservation ||
  mongoose.model('BootstrapReservation', bootstrapReservationSchema);

export default BootstrapReservation;
