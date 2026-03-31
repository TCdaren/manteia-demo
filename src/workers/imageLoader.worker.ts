self.onmessage = async (e: MessageEvent) => {
  const { start, prefix, suffix } = e.data;
  
  let i = start;
  let consecutiveErrors = 0;
  const maxConsecutiveErrors = 1; // 只要失败1次就认为到底了，因为图片序列通常是连续的
  
  while (consecutiveErrors < maxConsecutiveErrors) {
    const paddedNum = i.toString().padStart(4, '0');
    const url = `${prefix}${paddedNum}${suffix}`;
    
    try {
      const response = await fetch(url);
      
      // 在 SPA 或 Vite 开发服务器中，如果请求一个不存在的文件，可能会返回 index.html
      // 此时 response.ok 是 true，但 Content-Type 是 text/html 而不是 image
      const contentType = response.headers.get('content-type');
      const isImage = contentType && contentType.startsWith('image/');

      if (response.ok && isImage) {
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        
        self.postMessage({
          type: 'progress',
          index: i,
          url: objectUrl,
          originalUrl: url
        });
        
        consecutiveErrors = 0; 
        i++;
      } else {
        // 如果不是 2xx，或者虽然是 2xx 但返回的是 html (比如 Vite fallback)，都算作失败
        consecutiveErrors++;
        i++;
      }
    } catch (error) {
      // 网络错误等
      consecutiveErrors++;
      i++;
    }
  }
  
  const totalLoaded = i - start - maxConsecutiveErrors;
  
  self.postMessage({ 
    type: 'done',
    total: totalLoaded
  });
};
