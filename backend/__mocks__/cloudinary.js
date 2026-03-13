export const v2 = {
  config: () => {},
  uploader: {
    upload: async () => ({
      secure_url: 'http://res.cloudinary.com/demo/image/upload/sample.jpg',
      public_id: 'test_public_id',
      resource_type: 'image',
      format: 'jpg',
      bytes: 1024,
    }),
    destroy: async () => ({ result: 'ok' }),
    upload_stream: (_opts, cb) => {
      cb(null, { secure_url: 'http://res.cloudinary.com/demo/image/upload/sample.jpg' });
      return { end: () => {} };
    },
  },
  api: {
    delete_resources: async () => ({ deleted: {} }),
  },
};
export default v2;
