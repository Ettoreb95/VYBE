export default class MockServer {
  constructor() {
    this.events = {};
  }
  on() {
    return this;
  }
  emit() {
    return this;
  }
  to() {
    return this;
  }
  in() {
    return this;
  }
  use() {
    return this;
  }
  adapter() {
    return this;
  }
}
export const Server = MockServer;
