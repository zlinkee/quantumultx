var node = $environment.params;
var IP = $prefs.valueForKey("MaskIP");

if (!IP) {
  IP = "隐藏IP段 = 关闭 / 开启写入打开";
  $prefs.setValueForKey(IP, "MaskIP");
}
var request = $task.fetch({
  url: "https://my.ippure.com/v1/info",
  method: "GET",
  opts: { policy: node }
});
var timeout = new Promise(function (_, r) {
  setTimeout(function () {
    r(new Error("timeout"));
  }, 8000);
});
Promise.race([request, timeout]).then(function (resp) {
  if (resp.statusCode !== 200) {
    $done({ title: "返回状态码 " + resp.statusCode });
    return;
  }
  var data = JSON.parse(resp.body);
  var score = data.fraudScore;
  var ip = data.ip;
  var type = data.isResidential ? "类型家宽" : "类型机房";
  var bcast = data.isBroadcast ? "广播IP" : "非广播IP";

  if (/^隐藏IP段 = 打开/.test(IP)) {
    ip = ip.replace(/\.(\d+)$/, function (_, last) {
      return "." + "*".repeat(last.length);
    });
  }
  var html = `
    <div style="text-align:center;font-family:-apple-system;">
      <div style="font-family:'Avenir Next';font-size:52px;font-weight:600;line-height:1.5;color:${score <= 30 ? "#29CE54" : score < 60 ? "#FF7B50" : "#E73D3D"};">${score}<span style="font-size:35px;">%</span></div>
      <div style="line-height:1.8;">&nbsp;</div>
      <div style="font-size:17px;font-weight:500;">IP ${ip}</div>
      <div style="color:#999;">—</div>
      <div style="font-size:16px;font-weight:500;">${type}</div>
      <div style="color:#999;">—</div>
      <div style="font-size:16px;font-weight:500;">${bcast}</div>
      <div style="color:#999;">—</div>
      <div style="font-size:16px;font-weight:500;">节点${node}</div>
    </div>
  `;

  $done({
    title: "测速结果",
    htmlMessage: html
  });
}).catch(function () {
  $done({ title: "查询请求失败或超时" });
});
