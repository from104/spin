---
title: "winget 새 버전은 지난 매니페스트를 고쳐 직접 PR로 내고, MSI는 시험용 Windows VM에서 먼저 설치해 본다"
author: Seo
date: 2026-12-28
branch: claude/project-thread-o8uv21
cost: { minutes: 6, tokens: 146587 }
id: l-0ec82e4a
scope: repo
status: active
src: agent
---

## Decided
- winget 제출은 릴리스 CI에 없고 손으로 한다. 이미 병합된 직전 버전의 매니페스트를 복사해 버전에 묶인 값만 바꾼다. 설명 문구와 UpgradeCode를 그대로 이어 가기 위해서다.
- 설치 파일은 setup.exe가 아니라 MSI를 쓴다. 첫 등록(0.6.9)이 MSI였고 UpgradeCode가 같아야 이전 판을 교체한다.
- 스키마 버전은 제출 시점의 winget-pkgs PR 양식이 요구하는 것에 맞춘다. 0.7.0에서 1.12를 1.28로 올렸다.

In the code:
- 바꾸는 값: PackageVersion, InstallerUrl, InstallerSha256, ProductCode(두 곳), ReleaseDate, ReleaseNotesUrl
- 위치: microsoft/winget-pkgs 의 manifests/f/from104/SPIN/<버전>/, 파일 4개
- 0.7.0 PR: https://github.com/microsoft/winget-pkgs/pull/519981

## Tried and ruled out
- winget-pkgs clone은 하지 않았다. 저장소가 매우 크고, GitHub API로 fork에 브랜치·트리·커밋을 만들면 충분하다.

## Watch out
- ProductCode는 버전마다 바뀐다. 새 MSI의 Property 표에서 읽는다. 이전 값을 남기면 winget이 설치된 버전을 잘못 알아본다.
- 시험용 VM(wintest)에는 winget이 없다. msiexec 설치·실행·제거와 JSON 스키마 검증은 되지만 winget validate·install은 못 한다. PR 양식의 두 칸은 비우고 이유를 적는다.
- 0.6.9에서 0.7.0으로 올리는 설치는 시험하지 않았다.
