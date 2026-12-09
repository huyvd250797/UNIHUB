import { createServer } from "node:http";
// Dữ liệu giả hoàn toàn, mô phỏng DOM đã quan sát; KHÔNG phải dữ liệu EPU.
export async function fixture(
  mode: "normal" | "confirm" | "reject" = "normal",
) {
  const state = {
    expired: false,
    stalled: false,
    detailBroken: false,
    queryCalls: 0,
  };
  const headers = [
    "",
    "",
    "STT",
    "MSSV",
    "Họ đệm",
    "Tên",
    "Giới tính",
    "Ngày sinh",
    "Khoa",
    "Ngành",
    "Mã lớp",
    "Lớp",
  ];
  const row = (id: number) =>
    `<tr class="k-master-row"><td class="k-hierarchy-cell"><a href="#" onclick="expand(event,${id})">+</a></td><td><input type="checkbox" id="grid_ckb_select_${id}"></td><td>${id}</td><td>TEST00${id}</td><td>SINH VIÊN</td><td>MẪU ${id}</td><td>Nữ</td><td>01/01/2000</td><td>Khoa mẫu</td><td>Ngành mẫu</td><td>LOP-THU</td><td>LOP-THU</td></tr>`;
  const screen = () => `<!doctype html><html lang="vi"><body>
    <select id="ArrIDKhoaHoc[]" multiple><option value="26">2026</option><option value="25">2025</option></select>
    <select id="ArrIDLopHoc[]" multiple><option value="class1">LOP-THU</option></select>
    <button id="btnTimGrid" onclick="loadPage(1)">Tìm kiếm</button>
    <div id="gridHoSoSinhVien"></div>
    <script>let current=1;
    function loadPage(p){document.getElementById('gridHoSoSinhVien').insertAdjacentHTML('beforeend','<div class="k-loading-mask">Loading...</div>');
      fetch('/QLSV/HSSV_GridDanhSachHoSoSinhVien?page='+p).then(async r=>{if(r.redirected){location.href=r.url;return;} document.getElementById('gridHoSoSinhVien').innerHTML=await r.text();current=p;});}
    function expand(event,id){event.preventDefault();const row=event.target.closest('tr');const xhr=new XMLHttpRequest();xhr.open('GET','/QLSV/Detail?id='+id);xhr.onload=()=>{row.insertAdjacentHTML('afterend',xhr.responseText);setTimeout(()=>{document.querySelector('span[id="MaSinhVien"]').textContent='TEST00'+id;},60);};xhr.send();}
    document.getElementById('ArrIDKhoaHoc[]').addEventListener('change',()=>{const s=document.getElementById('ArrIDLopHoc[]');s.innerHTML='<option value="class1">LOP-THU</option>';});
    </script></body></html>`;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url || "/", "http://fixture");
    res.setHeader("Content-Type", "text/html;charset=utf-8");
    if (url.pathname === "/login.html") {
      if (req.method === "POST") {
        res.end(
          mode === "reject"
            ? '<div id="msg-login-fail">Sai tài khoản</div>'
            : mode === "confirm"
              ? `<div class="jconfirm">Tài khoản đang đăng nhập ở thiết bị khác<button onclick="location.href='/ASecurity/ConfirmPortalSession'">Đồng ý</button><button onclick="fetch('/ASecurity/CancelPortalSession').then(()=>location.href='/login.html')">Không đồng ý</button></div>`
              : `<script>location.href='/HeThong'</script>`,
        );
        return;
      }
      res.end(
        '<form id="form-login" method="post"><input id="UserName" name="UserName"><input id="Password" name="Password" type="password"><button type="submit">Đăng nhập</button></form>',
      );
      return;
    }
    if (url.pathname === "/ASecurity/CancelPortalSession") {
      res.end("{}");
      return;
    }
    if (url.pathname === "/ASecurity/ConfirmPortalSession") {
      res.writeHead(302, { Location: "/HeThong" });
      res.end();
      return;
    }
    if (url.pathname === "/HeThong") {
      res.end("<h1>Dashboard</h1>");
      return;
    }
    if (url.pathname === "/QLSV/HSSV_DanhSachHoSoSinhVien") {
      res.end(screen());
      return;
    }
    if (url.pathname === "/QLSV/HSSV_GridDanhSachHoSoSinhVien") {
      state.queryCalls++;
      if (state.expired) {
        res.writeHead(302, { Location: "/login.html" });
        res.end();
        return;
      }
      const page = state.stalled
        ? 1
        : Number(url.searchParams.get("page") || 1);
      res.end(
        `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${page === 1 ? row(1) + row(2) : row(3)}</tbody></table><div class="k-pager-info">${page === 1 ? "1 - 2" : "3 - 3"} của 3</div><div class="k-pager-sizes">2 mẫu tin/trang</div><a title="Trang tiếp theo" href="#" onclick="event.preventDefault();loadPage(${page + 1})">next</a>`,
      );
      return;
    }
    if (url.pathname === "/QLSV/Detail") {
      const fields = {
        "HKTT Tỉnh": "Tỉnh mẫu",
        "HKTT Huyện": "",
        "HKTT Phường xã": "Phường mẫu",
        "Địa chỉ thường trú": "Số 01, đường mẫu",
        "Địa chỉ liên lạc": "Địa chỉ liên lạc mẫu",
        "Địa chỉ tạm trú": "",
      };
      const entries = Object.entries(fields).filter(
        ([key]) => !state.detailBroken || key !== "Địa chỉ thường trú",
      );
      res.end(
        `<tr class="k-detail-row"><td colspan="12"><label><b>Mã sinh viên:</b><span id="MaSinhVien"></span></label>${entries.map(([key, value], i) => `<div><label><b>${key}:</b><span id="addr_${i}">${value}</span></label></div>`).join("")}</td></tr>`,
      );
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("fixture port");
  return {
    origin: `http://127.0.0.1:${address.port}`,
    state,
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}
