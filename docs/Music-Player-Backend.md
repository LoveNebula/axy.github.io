# 音乐播放器完整版接入说明

## 背景

左下角音乐播放器默认使用公开 Meting 实例，网易云对未登录/版权歌曲只给 **30 秒试听**。

要解锁**完整版**音频，需要自建后端代理（用你的网易云登录 Cookie）。方案已就绪，分三步：

## 步骤 1：获取网易云 Cookie

1. 浏览器登录 https://music.163.com
2. `F12` → `Application`（应用）→ `Cookies` → `https://music.163.com`
3. 复制 **`MUSIC_U`** 的值

## 步骤 2：部署后端到 Vercel

后端项目已准备好（独立目录 `F:/code/netease-api/`，或见其 README.md）。

快速路径：Fork https://github.com/NeteaseCloudMusicApiEnhanced/api-vercel-init → Vercel 导入 → 配置环境变量 `NETEASE_COOKIE=MUSIC_U=你的值` → Deploy → 得到 `https://xxxx.vercel.app`。

## 步骤 3：填入前端配置

打开 `src/components/MusicPlayer.vue`，把 `API_BASE` 改成你的后端地址：

```js
// 部署后填入你的 Vercel API 地址
const API_BASE = 'https://xxxx.vercel.app'
```

重新构建部署网站即可。

## 工作原理

- `API_BASE` 为空时：走 Meting 降级（30 秒试听）
- `API_BASE` 配置后：走自建后端，`/playlist/detail` 拿歌单，`/song/url` 拿完整版音频（播放时懒加载）
- 后端不可用时自动降级 Meting，不会完全不可用

## 注意事项

- Cookie 是登录凭证，只配置到你自己部署的 Vercel 环境变量，**不要写进前端代码或公开仓库**
- 你的账号需是网易云黑胶 VIP，部分严格版权歌曲即使登录也可能仍是试听（后端已集成多音源解灰，会自动尝试换源）
- `*.vercel.app` 国内访问可能不稳定，建议绑定自定义域名
