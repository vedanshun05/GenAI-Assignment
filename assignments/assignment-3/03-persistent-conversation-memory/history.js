import mongoose from "mongoose";
import Conversation from "./Conversation.js";
import Message from "./Message.js";

export const mongoHistory = {
  read(conversationId) {
    return Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 })
      .select("role content -_id").lean();
  },
  async append(conversationId, pair) {
    await mongoose.connection.transaction(async session => {
      await Conversation.updateOne({ _id: conversationId },
        { $setOnInsert: { title: pair[0].content.slice(0, 100) } },
        { upsert: true, session });
      await Message.insertMany(pair.map(message => ({ conversationId, ...message })), { session });
    });
  },
  async clear(conversationId) {
    await mongoose.connection.transaction(async session => {
      await Message.deleteMany({ conversationId }, { session });
      await Conversation.deleteOne({ _id: conversationId }, { session });
    });
  },
  async list() {
    const rows = await Conversation.find().sort({ updatedAt: -1, _id: 1 }).lean();
    return rows.map(({ _id: id, title, updatedAt }) => ({ id, title, updatedAt }));
  },
  exists: id => Conversation.exists({ _id: id })
};
