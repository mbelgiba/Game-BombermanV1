/* Network manager — WebSocket client with auto-reconnect */
export class Network {
  constructor() {
    this.ws = null;
    this.handlers = {};
    this.url = '';
    this.reconnectTimer = null;
    this.connected = false;
    this.messageQueue = [];
  }

  connect(url) {
    this.url = url;
    this._open();
  }

  _open() {
    if (this.ws) { try { this.ws.close(); } catch(e) {} }
    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      this.connected = true;
      clearTimeout(this.reconnectTimer);
      this._emit('connected', {});
      // Flush queued messages
      while (this.messageQueue.length) this._send(this.messageQueue.shift());
    };

    this.ws.onmessage = (e) => {
      try { this._emit('message', JSON.parse(e.data)); } catch(ex) {}
    };

    this.ws.onclose = () => {
      this.connected = false;
      this._emit('disconnected', {});
      this.reconnectTimer = setTimeout(() => this._open(), 3000);
    };

    this.ws.onerror = () => {
      this.ws.close();
    };
  }

  send(msg) {
    if (this.connected) this._send(msg);
    else this.messageQueue.push(msg);
  }

  _send(msg) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  on(event, handler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
    return () => { this.handlers[event] = this.handlers[event].filter(h => h !== handler); };
  }

  _emit(event, data) {
    if (event === 'message' && data.type) {
      (this.handlers[data.type] || []).forEach(h => h(data));
    }
    (this.handlers[event] || []).forEach(h => h(data));
  }

  disconnect() {
    clearTimeout(this.reconnectTimer);
    this.connected = false;
    this.ws?.close();
  }
}

export const network = new Network();
