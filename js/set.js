/*
作者: imsyy
主页：https://www.imsyy.top/
GitHub：https://github.com/imsyy/home
版权所有，请勿删除
*/

/* 自定义配置 */
/* 尚未完善 */
$(function () {
    let url = "../setting.json"
    $.getJSON(
        url,
        function (data) {
            /* 页头数据 */
            $('title').text(data.title);
            $('#loading-title').html(data.title);
            $("meta[name='description']").attr('content', data.description);
            $("meta[name='keywords']").attr('content', data.keywords);
            $("meta[name='author']").attr('content', data.author);
            /* 基础信息 */
            $("#logo-img").attr("src", data.logo_img);
            $('#logo-text-1').html(data.logo_text_1);
            $('#logo-title-other').html(data.logo_text_1);
            $('#logo-text-small').html(data.logo_text_1);
            $('#logo-sub').html(data.logo_sub || '');
            /* 副标题为空时（中文标题）隐藏 .top 之类的后缀 */
            if (data.logo_text_2) {
                $('#logo-text-2').html("." + data.logo_text_2).show();
                $('#logo-title-other-small').html("." + data.logo_text_2).show();
                $('#logo-text-small').html(data.logo_text_1 + "." + data.logo_text_2);
            } else {
                $('#logo-text-2').hide();
                $('#logo-title-other-small').hide();
            }
            /* 社交链接 */
            $('#github').attr('href', "https://github.com/" + data.github);
            $('#qq').attr('href', "https://wpa.qq.com/msgrd?v=3&uin=" + data.qq + "&site=qq&menu=yes");
            $('#email').removeAttr('href').on('click', function (e) {
                e.preventDefault();
                copyText(data.email);
            });
            $('#bilibili').attr('href', "https://space.bilibili.com/" + data.bilibili);
            $('#telegram').attr('href', "https://t.me/" + data.telegram);
            /* 快捷链接 */
            /* 快捷链接：地址为空时视为不可点击 */
            [1, 2, 3, 4, 5, 6].forEach(function (i) {
                let item = data['link_' + i];
                let $link = $('#link-url-' + i);
                $('#link-icon-' + i).attr('class', item[1]);
                $('#link-name-' + i).html(item[2]);
                if (item[0]) {
                    $link.attr('href', item[0]).removeClass('link-disabled');
                } else {
                    $link.removeAttr('href').addClass('link-disabled');
                }
            });
            //页脚版权
            $('#power-text').html(data.Copyright_text);
            $('#beian').html("&amp;&nbsp;" + data.beian);
        }
    )
});

// 复制文本到剪贴板：优先 Clipboard API，非安全上下文回退到 execCommand
function copyText(text) {
    function success() {
        iziToast.show({
            icon: "fa-solid fa-envelope",
            timeout: 2200,
            message: '邮箱已复制：' + text,
        });
    }

    function fail() {
        iziToast.show({
            icon: "fa-solid fa-triangle-exclamation",
            timeout: 2600,
            message: '复制失败，请手动复制：' + text,
        });
    }

    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(success).catch(fail);
        return;
    }

    let textarea = $('<textarea>').val(text).css({
        position: 'fixed',
        top: '-9999px',
        opacity: 0
    }).appendTo('body');
    textarea[0].select();
    try {
        document.execCommand('copy') ? success() : fail();
    } catch (err) {
        fail();
    }
    textarea.remove();
}

// 背景图片 Cookies 
function setBgImg(bg_img) {
    if (bg_img) {
        Cookies.set('bg_img', bg_img, {
            expires: 36500
        });
        return true;
    }
    return false;
};

// 获取背景图片 Cookies
function getBgImg() {
    let bg_img_local = Cookies.get('bg_img');
    if (bg_img_local && bg_img_local !== "{}") {
        return JSON.parse(bg_img_local);
    } else {
        setBgImg(bg_img_preinstall);
        return bg_img_preinstall;
    }
}

let bg_img_preinstall = {
    "type": "1", // 1:默认背景 2:每日一图 3:随机风景 4:随机动漫
    "2": "https://api.dujin.org/bing/1920.php", // 每日一图
    "3": "https://api.ixiaowai.cn/gqapi/gqapi.php", // 随机风景
    "4": "https://api.ixiaowai.cn/api/api.php" // 随机动漫
};

// 更改背景图片
function setBgImgInit() {
    let bg_img = getBgImg();
    $("input[name='wallpaper-type'][value=" + bg_img["type"] + "]").click();

    switch (bg_img["type"]) {
        case "1":
            $('#bg').attr('src', `./img/background${1 + ~~(Math.random() * 10)}.webp`) //随机默认壁纸
            break;
        case "2":
            $('#bg').attr('src', bg_img_preinstall[2]); //必应每日
            break;
        case "3":
            $('#bg').attr('src', bg_img_preinstall[3]); //随机风景
            break;
        case "4":
            $('#bg').attr('src', bg_img_preinstall[4]); //随机动漫
            break;
    }
};

$(document).ready(function () {
    // 壁纸数据加载
    setBgImgInit();
    // 设置背景图片
    $("#wallpaper").on("click", ".set-wallpaper", function () {
        let type = $(this).val();
        let bg_img = getBgImg();
        bg_img["type"] = type;
        iziToast.show({
            icon: "fa-solid fa-image",
            timeout: 2500,
            message: '壁纸设置成功，刷新后生效',
        });
        setBgImg(bg_img);
    });
});

// 昼夜背景切换：白天（06:00-18:00）用白底，夜间用黑底
function applyDayNightBg() {
    let hour = new Date().getHours();
    let isDay = hour >= 6 && hour < 18;
    let src = isDay ? './img/bg-day.jpg' : './img/bg-night.jpg';
    document.body.classList.toggle('day-mode', isDay);
    if ($('#bg').attr('src') !== src) {
        $('#bg').attr('src', src);
    }
}
$(document).ready(function () {
    applyDayNightBg();
});
$(window).on('load', applyDayNightBg);
setInterval(applyDayNightBg, 60000);