# Đảo Bạo Chúa (gamevipro)

Game 3D nhiều người chơi trên web: nhập vai khủng long, ăn để tiến hóa, con lớn nuốt con bé.

## Chơi

- 27 loài khủng long, hai nhánh (ăn thịt, ăn cỏ), bốn bậc tiến hóa, mỗi lần tiến hóa được chọn một trong ba loài.
- 11 hệ nguyên tố khắc chế lẫn nhau. Đánh hai hệ khác nhau lên cùng một con thì nổ phản ứng.
- Mỗi loài có ba chiêu riêng (E, Q, F). Đòn cắn tự bắt con trong tầm trước mặt.
- 13 loại cây có phép: tăng sức, hồi máu, tàng hình, khổng lồ, quả nổ, cây bắt mồi và nhiều loại khác.
- Con nhẹ hơn 6 lần thì bị nuốt chửng. Ngang cỡ thì phải đánh. Con to không hạ được người chơi khỏe bằng một đòn.
- 13 đột biến để chọn khi lớn lên, ba nhiệm vụ chạy liên tục, thưởng khi hạ liên tiếp hoặc hạ người nặng nhất đảo.
- Sự kiện trên đảo: mưa tinh thể, trùm nguyên tố, bão nguyên tố.
- Thời tiết (nắng, mây, mưa, giông, sương mù, tro núi lửa) và ngày đêm giống nhau cho mọi người chơi.
- Đấu trường 5 phút: tám khủng long trưởng thành trong một vòng đấu, nặng như nhau, có xếp hạng. Thiếu người thì máy vào thay. Mã phòng đấu bắt đầu bằng DT và dài 6 chữ.
- Chơi chung: đảo chung, phòng riêng bằng mã, hoặc một mình. Tối đa 10 người một đảo.

## Chạy trên máy

```
npm install
npm run dev      # mở http://localhost:5173
npm test         # kiểm tra luật chơi
npm run build    # bản để đưa lên Vercel
```

## Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `src/sim.js`, `src/data.js` | Luật chơi, chỉ số loài, trí khôn của thú máy. Không phụ thuộc màn hình |
| `src/elements.js`, `src/skills.js`, `src/cast.js` | Hệ nguyên tố, bảng chiêu của từng loài, phần tính đòn |
| `src/saga.js` | Đột biến, nhiệm vụ, sự kiện |
| `src/arena.js` | Đấu trường: trận, điểm, đối thủ máy, bảng cân sức `TUNE` |
| `src/fx/` | Hiệu ứng chiêu, hạt, sét, ánh sáng, xử lý hình cuối |
| `src/session.js`, `src/net/` | Phòng chơi ngang hàng (WebRTC). Người vào sớm nhất giữ thế giới, rời đi thì người kế tiếp thay |
| `src/world/` | Địa hình, cây cỏ, nước, bầu trời, thời tiết |
| `src/dino/` | Da, model, chuyển động bước chân |
| `tools/dino/` | Tạo hình 29 con vật bằng Python: `python3 tools/dino/build.py` (cần numpy, scipy, scikit-image, fast_simplification) |
| `tools/tex/` | Tạo toàn bộ hoa văn da, đất, lá: `python3 tools/tex/make.py` |
| `shell/` | Vỏ app Windows (Tauri) và Android, GitHub Actions tự dựng vào `public/download` |

Thử chiêu: mở trang với `?dbg&nolock`, trong bảng điều khiển gõ `await lab.set("rex", 0); await lab.go(1)`.

Đo: `node tools/bite-check.mjs` (tỉ lệ cắn trúng), `node tools/newbie.mjs compy` (người mới lớn nhanh cỡ nào).

`node tools/arena.mjs 10 novice` (người mới xếp hạng mấy trong đấu trường). Trang mở với `?nogl` chạy không cần đồ họa 3D, để kiểm tra bảng chọn và phòng chơi.

Độ khó: sửa `mercy`, `cushion` trong `src/cast.js`, `QUOTA` trong `src/sim.js`, `NEED`, `SWALLOW` và bảng `SPECIES` trong `src/data.js`.

Toàn bộ model, hoa văn và âm thanh do mã trong kho này sinh ra, không dùng tài nguyên của bên thứ ba.
