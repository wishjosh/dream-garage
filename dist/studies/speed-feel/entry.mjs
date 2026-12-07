const params = new URLSearchParams(location.search);
const frame = document.querySelector('iframe');
const url = new URL('../../?study=speed-feel', location.href);
if (params.get('qa') === '1') {
  url.searchParams.set('qa', '1');
  if (params.get('review') === '1') url.searchParams.set('review', '1');
}
frame.src = url.href;
