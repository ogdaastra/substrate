// Worker timers keep running at full speed in background tabs, unlike the page's own timers.
setInterval(() => postMessage(0), 5000);
