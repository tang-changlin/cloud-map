# 全国云量预报地图：GitHub 部署与版本规则

## 部署方式

- 静态文件部署在 GitHub Pages：分支 `main`，目录 `/ (root)`。
- 每次推送代码到 `main`，GitHub Pages 会自动重新部署。
- 不需要运行 `server.js` 或 `Dockerfile`；这两个文件只保留给支持后端的环境。
- 高德 `/ssr/place/` 链接的自动网页解析依赖同源后端，GitHub Pages 不支持。带经纬度的链接（如 `uri.amap.com/marker?...`）可直接导入，也可使用「＋ 地图选点」。

## 数据自动更新

`.github/workflows/update.yml` 在北京时间每天 09:10、21:10 自动运行，也可在 Actions 页面手动触发「更新云量数据」。当前远程工作流会：

1. 更新 370 个城市和 164 个景点；
2. 校验脚本以原子方式写入 `data.json` 和 `spots.json`，抓取失败时保留旧数据；
3. 有变化时，以 `数据更新 YYYY-MM-DD HH:mm UTC` 单独提交并推送。

县区数据与 ECMWF IFS 云场已纳入 Git 版本管理，但**当前远程定时工作流尚不自动更新它们**。仓库保留了 `update_counties.js` 和 `build_ifs_cloud.py`，供受控更新使用；只有将完整工作流写入 `.github/workflows/update.yml` 后，才能把县区和云场描述为自动更新。

代码提交与数据提交分开，因此回退代码时不需要回退天气数据。

## 后续每次修改的规则

1. **一次需求一个小提交**：每个功能、修复或样式修改单独提交，不把多个无关修改混在一起。
2. **提交信息可检索**：功能使用 `功能：…`，修复使用 `修复：…`，样式使用 `样式：…`，数据更新由机器人使用 `数据更新…`。
3. **只快进、不强推**：`main` 不使用 `git push --force`，不执行 `git reset` 后覆盖远端。历史保持线性，优先在合并后使用普通提交或 `git pull --rebase` 整理本地未推送提交。
4. **回退用反向提交**：优先执行 `git revert <commit>`，生成一个“撤销修改”的新提交。该操作不改变旧历史，也不会影响后续数据提交。若数据仍要保留，只回退对应的代码提交，不回退 `数据更新…` 提交。
5. **推送即发布**：回退提交推送到 `main` 后，GitHub Pages 自动部署回退后的版本。回退结果在 GitHub 的 commit 历史中可直接查看。
6. **大文件不进仓库**：不要提交 `node_modules`、`dist` 或数百 MB 的地形包。当前 3—11 级地形从已核对完整的旧版资源地址加载。

## 常用命令

```bash
# 查看历史
git log --oneline --graph --decorate -30

# 回退某一个代码提交，并生成新的反向提交
git revert <commit>

# 正常推送反向提交；不要强推
git push origin main

# 推送后查看 GitHub Pages 状态
# 仓库 → Actions → pages-build-deployment
```

也可在 GitHub 对应 commit 页面选择 **Revert**，生成 Pull Request 后合并；不要删除旧提交或重写远程历史。
