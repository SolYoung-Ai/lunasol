-- 封面动效：'' 静态封面；'long' 长图轮播（封面固定 3:4，鼠标悬停时从上到下缓慢滚动展示整张长图）
ALTER TABLE templates ADD COLUMN cover_motion TEXT NOT NULL DEFAULT '';
