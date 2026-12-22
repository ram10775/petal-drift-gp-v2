# Petal Drift GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ram10775/petal-drift-gp-v2/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ram10775/petal-drift-gp-v2/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Petal Drift GP 是一款櫻花瓣主題的純 HTML5 Canvas 卡丁車競速遊戲——3 圈、4 台車、道具漂移賽，無任何 build 步驟。Bounty 頁面：https://make.fun/bounty/best-kart-racer-game-20261222-1600

## 執行

```bash
node serve.ts --port 8090
```

瀏覽器開啟 `http://localhost:8090` 即玩。

## 操作

- **WASD / 方向鍵**：油門、煞車、轉向
- **Space**：漂移（集氣加速）
- **E**：使用道具

## 技術

純 Canvas + TypeScript ESM，無 bundler、無框架、無外部資源。`serve.ts` 為零依賴靜態檔伺服器。MIT 授權。