// أي طلب على /db/* بيترفض هنا قبل ما يوصل لأي ملف. الملفات دي داخلية ومش بتنشر.
export const onRequest: PagesFunction = async () =>
  new Response("Not Found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store, max-age=0",
      "x-robots-tag": "noindex, nofollow",
    },
  });
