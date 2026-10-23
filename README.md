# 迹 · Ji

以训练规划与记录为起点，后续扩展饮食管理和 AI 辅助。0.1.0 已实现并部署自建账号登录闭环与两档会员框架；训练计划为 0.2.0，饮食和具体会员权益尚未实现。云端结果见[账号与会员部署验收](docs/verification/2026-10-23-account-cloud-deployment.md)。

开发及 AI 协作统一从 **[AGENTS.md 核心目录](AGENTS.md)** 开始，按任务阅读对应文档。

## 快速开始

准备 Temurin Java 25 LTS、Node.js 24、pnpm 10.33.0 和 Docker Desktop Linux engine。
按[开发环境说明](docs/development.md)创建本地配置，分别启动数据库、后端和前端。

~~~powershell
docker volume create docker_redisdata
docker compose -f infra/compose.yaml --env-file infra/.env up -d --wait
~~~

后端终端：

~~~powershell
cd backend
.\mvnw.cmd spring-boot:run
~~~

前端终端：

~~~powershell
cd frontend
pnpm install --frozen-lockfile
pnpm dev
~~~

首页：http://127.0.0.1:5173/ 。开发文档：http://127.0.0.1:8080/swagger-ui/index.html 。

版本依据为 [VERSION](VERSION)，发布内容见 [CHANGELOG.md](CHANGELOG.md)。
完整检查方法见[测试说明](docs/testing.md)，发布方法见[版本管理](docs/versioning.md)。
