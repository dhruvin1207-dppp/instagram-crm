import axios from 'axios';

async function test(username: string) {
  try {
    const r = await axios.get(`https://insta-stories-viewer.com/${username}/`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    const text = r.data;
    const match = text.match(/class="profile__avatar-pic"[^>]*src="([^"]+)"/i) || text.match(/<img[^>]+class="[^"]*avatar[^"]*"[^>]*src="([^"]+)"/i);
    console.log(username, match ? match[1] : 'No avatar found');
  } catch (e: any) {
    console.log(username, 'err:', e.message);
  }
}

async function main() {
  await test('dhruvin_1207');
  await test('cristiano');
  await test('griwa_automation');
}

main();
