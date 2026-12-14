---
draft: true
slug: example-event
publishedDate: "2026-12-01"
date: "2026-12-01"
time: "10:00"
replacesLunarPractice: false
image: null
title:
  zh-hans: "填写法会名称"
  zh-hant: "填寫法會名稱"
  en: "Enter the Dharma Assembly name"
description:
  zh-hans: "填写已核准的活动说明。"
  zh-hant: "填寫已核准的活動說明。"
  en: "Enter the confirmed Dharma Assembly details."
---

这是维护模板，不会在网站上显示。复制到新文件后，修改 slug、公告发布日期 publishedDate、法会举行日期 date、时间及三语标题与说明。连续多日的法会请填上最后一天 endDate。确认后将 draft 改成 false。法会默认费城时间上午 10:00 开始。特别法会自动取代同日的周日共修和初一、十五法会，无需手动排除日期。公告自动加入最新消息、近期法会和活动日历。

若法会连续多日且每天同一时间开始，另加 `endDate: "2026-12-03"`（最后一天，包含当天），`date` 仍为第一天，`time` 为每天开始时间。活动日历会逐日显示；仍只需一份公告。单日法会省略 `endDate`。

法会公告详情自动加上共用功德回向文。若有专用回向文，可加 `dedication`，按上方 `description` 的格式填写三语内容。若需说明报名或供养安排，同样填写三语 `registration`；该法会会显示报名说明及寺院邮箱链接，不显示默认的「无需登记」提示。

无配图时保留 image: null。添加海报或照片时，将图片放入 public/images/，再用以下结构替换 image: null（填写实际文件路径、原图宽高及三语图片说明）：

```yaml
image:
  src: "/images/posters/your-poster.png"
  width: 1054
  height: 1492
  alt:
    zh-hans: "填写图片说明"
    zh-hant: "填寫圖片說明"
    en: "Describe the image"
```

如有同尺寸的三语海报，可将上面的 `src` 替换成以下对象；其他字段不变。每种语言均须提供有效路径，页面及预览会自动选择对应图片。仍只需一份公告。

```yaml
  src:
    zh-hans: "/images/posters/your-poster-zh-hans.png"
    zh-hant: "/images/posters/your-poster-zh-hant.png"
    en: "/images/posters/your-poster-en.png"
```
