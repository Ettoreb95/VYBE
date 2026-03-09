import client from './client';

export const getConversations = async () => {
  const res = await client.get('/messages/conversations');
  return res.data;
};

export const openConversationWithUser = async (userId) => {
  const res = await client.get(`/messages/conversation/${userId}`);
  return res.data;
};

export const getConversationMessages = async (conversationId, page = 1, limit = 20) => {
  const res = await client.get(`/messages/${conversationId}/messages?page=${page}&limit=${limit}`);
  return res.data;
};

export const sendMessage = async ({ conversationId, text, files }) => {
  const hasFiles = files && files.length > 0;
  if (hasFiles) {
    const form = new FormData();
    form.append('conversationId', conversationId);
    if (text) form.append('text', text);
    Array.from(files).forEach((f) => form.append('attachments', f));
    const res = await client.post('/messages/send', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  }
  const res = await client.post('/messages/send', { conversationId, text });
  return res.data;
};

export const markConversationRead = async (conversationId) => {
  const res = await client.put(`/messages/conversations/${conversationId}/read`);
  return res.data;
};
