export default function handler(req, res) {
  // فعال کردن CORS برای دسترسی بدون محدودیت
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  res.setHeader('Content-Type', 'application/json');

  // دیتای تستی API شما
  const apiData = {
    status: "success",
    project: "UniLife API",
    message: "DONE ",
    data: {
      author: "Hasti",
      version: "2.0"
    }
  };

  // ارسال پاسخ متنی به صورت JSON
  return res.status(200).json(apiData);
}