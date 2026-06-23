// 统一请求封装：自动拼接后端域名 + 注入 token + 跨域 + 错误处理
const API = {
  base: () => (window.API_BASE || ''),
  token: () => localStorage.getItem('token'),

  async request(method, url, body) {
    const fullUrl = this.base() + url;
    let res;
    try {
      res = await fetch(fullUrl, {
        method,
        mode: 'cors',
        headers: {
          'Content-Type': 'application/json',
          ...(this.token() ? { 'Authorization': `Bearer ${this.token()}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (err) {
      // 网络层失败（后端没开、CORS被拦、域名错）
      return { error: '无法连接服务器，请检查网络或后端地址配置', _netError: true };
    }

    if (res.status === 401) {
      localStorage.clear();
      if (!location.pathname.endsWith('index.html') && location.pathname !== '/')
        location.href = 'index.html';
      return { error: '登录已过期' };
    }

    const text = await res.text();
    let data; try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; }
    if (!res.ok && !data.error) data.error = `请求失败 (${res.status})`;
    return data;
  },

  get: (url) => API.request('GET', url),
  post: (url, body) => API.request('POST', url, body),
  put: (url, body) => API.request('PUT', url, body),
  delete: (url) => API.request('DELETE', url),
};
