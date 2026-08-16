import client from './client';

export const getConversations = async () => {
  const res = await client.get('/messages/conversations');
  return res.data;
};

export const openConversationWithUser = async (userId) => {
  const res = await client.post(`/messages/conversations/${userId}`);
  return res.data;
};

export const getConversationMessages = async (conversationId, cursor) => {
  const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : '';
  const res = await client.get(`/messages/${conversationId}${query}`);
  return res.data;
};

export const sendMessage = async ({ conversationId, text, files, onUploadProgress }) => {
  const hasFiles = files && files.length > 0;
  if (hasFiles) {
    const form = new FormData();
    if (text) form.append('text', text);
    Array.from(files).forEach((f) => form.append('files', f));
    const res = await client.post(`/messages/${conversationId}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return res.data;
  }
  const res = await client.post(`/messages/${conversationId}`, { text });
  return res.data;
};

export const markConversationRead = async (conversationId) => {
  const res = await client.put(`/messages/${conversationId}/read`);
  return res.data;
};
