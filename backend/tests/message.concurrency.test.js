/**
 * @jest-environment node
 */
import { describe, it, expect, beforeEach } from '@jest/globals';
import mongoose from 'mongoose';
import Conversation from '../models/conversation.model.js';
import { getOrCreateConversationService } from '../services/message.service.js';
import User from '../models/user.model.js';

describe('Messaggi - Concorrenza conversazioni', () => {
  let userA;
  let userB;

  beforeEach(async () => {
    const ua = await User.create({
      username: 'concurrency_user_a',
      email: 'concurrency_a@example.com',
      password: 'Password123!',
      name: 'A',
      surname: 'Test',
      age: 25,
      country: 'IT',
      sex: 'M',
      bio: '',
      profession: 'dev',
    });
    const ub = await User.create({
      username: 'concurrency_user_b',
      email: 'concurrency_b@example.com',
      password: 'Password123!',
      name: 'B',
      surname: 'Test',
      age: 25,
      country: 'IT',
      sex: 'M',
      bio: '',
      profession: 'dev',
    });
    userA = { userId: ua._id.toString() };
    userB = { userId: ub._id.toString() };
  });

  it('non crea conversazioni duplicate su chiamate concorrenti', async () => {
    const [r1, r2] = await Promise.all([
      getOrCreateConversationService({ userId: userA.userId, otherUserIdParam: userB.userId }),
      getOrCreateConversationService({ userId: userA.userId, otherUserIdParam: userB.userId }),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    const id1 = r1.body.data._id.toString();
    const id2 = r2.body.data._id.toString();
    expect(id1).toBe(id2);

    const count = await Conversation.countDocuments({
      participants: {
        $all: [
          new mongoose.Types.ObjectId(userA.userId),
          new mongoose.Types.ObjectId(userB.userId),
        ],
      },
    });
    expect(count).toBe(1);
  });
});
