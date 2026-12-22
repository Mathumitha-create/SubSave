import { api, err } from "./api";
async function download(path, name, json = false) {
  try {
    const r = await api.get(path, {
      responseType: json ? "json" : "blob",
    });
    const url = URL.createObjectURL(
      json
        ? new Blob([JSON.stringify(r.data, null, 2)], {
            type: "application/json",
          })
        : r.data,
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    err(e);
  }
}
export { download };
