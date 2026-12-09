
var node = $environment.params;

var maskIP = $prefs.valueForKey("HideIP");

if (!maskIP) {
    maskIP = "IP掩码当前:关闭 //开启写入:打开";
    $prefs.setValueForKey(maskIP, "HideIP");
}

var isMaskEnabled = /IP掩码当前\s*:\s*打开/.test(maskIP);

function ipMask(ipAddr) {
    if (!isMaskEnabled) return ipAddr;

    ipAddr = String(ipAddr);

    if (ipAddr.indexOf(":") === -1 || ipAddr.indexOf(".") !== -1) {
        return ipAddr.replace(/(\.\d+)$/, function(match) {
            return "." + "*".repeat(match.length - 1);
        });
    }

    var parts = ipAddr.split("::");
    var left = parts[0] ? parts[0].split(":") : [];
    var right = parts.length > 1 && parts[1] ? parts[1].split(":") : [];
    var missing = 8 - left.length - right.length;
    var groups = left.concat(Array(Math.max(0, missing)).fill("0"), right);

    if (groups.length !== 8) return ipAddr;

    for (var i = 4; i < 8; i++) {
        groups[i] = "*".repeat(groups[i].length || 1);
    }

    return groups.join(":");
}

var timeout = 5000;

function request() {
    return $task.fetch({
        url: "https://my.ippure.com/v1/info",
        method: "GET",
        timeout: timeout,
        headers: {
            "User-Agent": "Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1"
        },
        opts: { policy: node }
    }).then(function(res) {
        return {
            body: res.body,
            statusCode: res.statusCode
        };
    }).catch(function(err) {
        return {
            body: null,
            statusCode: null
        };
    });
}

function risk(score) {
    var num = Number(score);
    if (score === null || score === undefined || score === "" || !isFinite(num)) return { color: "#999999", score: "?" };
    if (num >= 50) return { color: "#E54A4A", score: num };
    if (num >= 20) return { color: "#E58A20", score: num };
    return { color: "#3DC472", score: num };
}

function errorResult(message, statusCode) {
    return {
        title: "查询结果",
        htmlMessage: `
            <div style="text-align:center;font-family:-apple-system;">
                <br>
                <div style="font-size:15px;font-weight:600;color:#E58A20;">
                    节点「${node}」${message}
                </div>
                ${statusCode ? `<div style="font-size:13px;color:#999;margin-top:10px;">HTTP状态码: ${statusCode}</div>` : ""}
            </div>
        `
    };
}

(async function() {
    var finished = false;

    function finish(result) {
        if (finished) return;
        finished = true;
        $done(result);
    }

    var timer = setTimeout(function() {
        finish(errorResult("请求超时! (" + timeout / 1000 + "秒)"));
    }, timeout);

    try {
        var result = await request();

        if (finished) return;

        clearTimeout(timer);

        if (!result.body || result.statusCode < 200 || result.statusCode >= 300) {
            finish(errorResult("请求失败!", result.statusCode));
            return;
        }

        var data = JSON.parse(result.body);
        var rslt = risk(data.fraudScore);
        var netw = data.isResidential ? "家庭宽带" : "数据中心";
        var bcas = data.isBroadcast ? "广播IP" : "非广播IP";
        var ip = ipMask(data.ip);

        var html = `
            <div style="text-align:center;font-family:-apple-system;">
                <div style="line-height:1.6;font-size:45px;font-family:Avenir Next;font-weight:600;color:${rslt.color};">${rslt.score}<span style="font-size:30px;">%</span>
                </div><br><br>
                
                <div style="text-align:center;font-size:15px;line-height:0.1;font-weight:500;">
                    <div>IP ${ip}</div>
                    <div style="color:#999;">—</div>
                    <div>${netw}</div>
                    <div style="color:#999;">—</div>
                    <div>${bcas}</div>
                    <div style="color:#999;">—</div>
                    <div>节点${node}</div>
                </div>
            </div>
        `;

        finish({
            title: "查询结果",
            htmlMessage: html
        });

    } catch (e) {
        clearTimeout(timer);
        finish(errorResult("请求失败!"));
    }
})();
