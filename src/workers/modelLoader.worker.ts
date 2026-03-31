self.onmessage = async (e: MessageEvent) => {
  const { url } = e.data;
  
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to load model: ${response.statusText}`);
    }

    // 获取总长度以便计算进度
    const contentLength = response.headers.get('content-length');
    const total = contentLength ? parseInt(contentLength, 10) : 0;
    
    if (total === 0) {
      // 如果服务器没有返回 content-length，直接读取全部并返回
      const arrayBuffer = await response.arrayBuffer();
      self.postMessage({ type: 'progress', progress: 100 });
      self.postMessage({ type: 'done', data: arrayBuffer }, [arrayBuffer]);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('ReadableStream not supported');
    }

    let loaded = 0;
    const chunks = [];

    while (true) {
      const { done, value } = await reader.read();
      
      if (done) {
        break;
      }

      chunks.push(value);
      loaded += value.length;

      // 发送加载进度
      const progress = Math.round((loaded / total) * 100);
      self.postMessage({ type: 'progress', progress });
    }

    // 将所有 chunk 合并成一个大的 ArrayBuffer
    const combinedArray = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
      combinedArray.set(chunk, offset);
      offset += chunk.length;
    }

    // 使用 Transferable Objects 将 ArrayBuffer 转移给主线程，实现零拷贝
    const arrayBuffer = combinedArray.buffer;
    self.postMessage({ type: 'done', data: arrayBuffer }, [arrayBuffer]);

  } catch (error) {
    self.postMessage({
      type: 'error',
      error: String(error)
    });
  }
};
