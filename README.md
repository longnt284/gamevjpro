# Đảo Bạo Chúa (gamevipro)

Game 3D nhiều người chơi trên web: nhập vai khủng long, ăn để tiến hóa, con lớn nuốt con bé.

## Chơi

- 15 loài khủng long, hai nhánh (ăn thịt, ăn cỏ), bốn bậc tiến hóa, mỗi lần tiến hóa được chọn một trong hai loài.
- Con nhẹ hơn 6 lần thì bị nuốt chửng. Ngang cỡ thì phải đánh.
- Thời tiết (nắng, mây, mưa, giông, sương mù, tro núi lửa) và ngày đêm giống nhau cho mọi người chơi.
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
| `src/session.js`, `src/net/` | Phòng chơi ngang hàng (WebRTC). Người vào sớm nhất giữ thế giới, rời đi thì người kế tiếp thay |
| `src/world/` | Địa hình, cây cỏ, nước, bầu trời, thời tiết |
| `src/dino/` | Da, model, chuyển động bước chân |
| `tools/dino/` | Tạo hình 17 con vật bằng Python: `python3 tools/dino/build.py` (cần numpy, scipy, scikit-image, fast_simplification) |
| `tools/tex/` | Tạo toàn bộ hoa văn da, đất, lá: `python3 tools/tex/make.py` |
| `shell/` | Vỏ app Windows (Tauri) và Android, GitHub Actions tự dựng vào `public/download` |

Độ khó: sửa `NEED`, `SWALLOW` và bảng `SPECIES` trong `src/data.js`.

Toàn bộ model, hoa văn và âm thanh do mã trong kho này sinh ra, không dùng tài nguyên của bên thứ ba.
