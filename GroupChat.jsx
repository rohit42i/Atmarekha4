import { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from './supabase';
import { getSiteRoute, navigateTo } from './routes';

const MAX_TEXT=700,SEND_GAP=5000,HOLD_MS=1000,LIMIT=100,SWIPE_TRIGGER_RATIO=.15,SWIPE_MIN=12;
const EMOJIS=['❤️','😂','😍','🔥','😭','😮','😎','🤯','🥹','😈','👀','👏','🙌','💀','🤡','🫶','✨','💯','🎉','🙏','😡','🤔','🥰','😴','🦚'];
const css=`
.group-chat-page{min-height:100dvh;height:100dvh;background:#08090a;color:#f5f5f7;display:flex;justify-content:center;font-family:'Poppins',sans-serif}.group-chat-shell{width:min(780px,100%);height:100dvh;background:#0f1011;display:flex;flex-direction:column;overflow:hidden}.group-chat-header{height:46px;min-height:46px;display:flex;align-items:center;gap:9px;padding:0 11px;background:#111213;border-bottom:1px solid rgba(255,255,255,.07);z-index:30}.group-chat-back{width:30px;height:30px;border:0;border-radius:9px;background:#1b1c1e;color:#eee;display:grid;place-items:center;font-size:20px;cursor:pointer}.group-chat-title{font-size:14px;font-weight:700;color:#f2f2f4}.group-chat-live{margin-left:auto;display:flex;align-items:center;gap:5px;font-size:8px;font-weight:700;letter-spacing:.08em;color:#777980}.group-chat-live i{width:6px;height:6px;border-radius:50%;background:#6bd18a;box-shadow:0 0 7px #6bd18a55}.group-chat-live.offline{color:#8f9299;border-color:rgba(255,255,255,.08)}.group-chat-live.offline i{background:#8b8d94;box-shadow:none}.group-chat-feed{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:16px 12px 20px;background:#0b0c0d;scrollbar-width:thin;-webkit-user-select:text;user-select:text;-webkit-touch-callout:none}.group-message{position:relative;display:flex;align-items:flex-end;gap:8px;max-width:94%;margin:0 0 15px;touch-action:pan-y;transition:transform .18s cubic-bezier(.22,.9,.24,1);will-change:transform;-webkit-user-select:text;user-select:text;-webkit-touch-callout:none}.group-message.mine{margin-left:auto;flex-direction:row-reverse}.group-message.same{margin-top:-5px;margin-bottom:12px}.group-message.swiping{transition:none}.group-swipe-hint{position:absolute;top:50%;width:30px;height:30px;margin-top:-15px;border-radius:50%;display:grid;place-items:center;background:#202226;border:1px solid rgba(255,255,255,.1);color:#aeb0b6;font-size:14px;box-shadow:0 5px 16px rgba(0,0,0,.3);pointer-events:none;opacity:.92;transform:scale(.92)}.group-swipe-hint.ready{background:#2b2e33;color:#fff;border-color:rgba(255,255,255,.2)}.group-message:not(.mine) .group-swipe-hint{left:-38px}.group-message.mine .group-swipe-hint{right:-38px}.group-avatar{width:36px;height:36px;min-width:36px;border-radius:50%;overflow:hidden;background:linear-gradient(145deg,#292a2d,#17181a);border:1px solid rgba(255,255,255,.12);display:grid;place-items:center;color:#d0d0d4;font-size:11px;font-weight:750;box-shadow:0 3px 12px #0008;cursor:pointer;flex:0 0 auto}.group-avatar img{width:100%;height:100%;object-fit:cover;display:block}.group-main{min-width:0;max-width:calc(100% - 44px)}.group-meta{display:flex;gap:6px;align-items:center;margin:0 7px 4px;color:#70727a;font-size:10px}.group-meta button{border:0;background:none;padding:0;color:#c9c9ce;font:inherit;font-weight:650;cursor:pointer}.group-message.mine .group-meta{justify-content:flex-end}.group-row{display:flex;align-items:flex-end;gap:6px}.group-message.mine .group-row{flex-direction:row-reverse}.group-bubble{max-width:min(570px,76vw);padding:9px 12px;border-radius:16px 16px 16px 5px;background:#191a1d;color:#ececef;font-size:14px;line-height:1.48;overflow-wrap:anywhere;box-shadow:0 1px 3px #0008;-webkit-user-select:text;user-select:text}.group-message.mine .group-bubble{background:#242529;border-radius:16px 16px 5px 16px;color:#fff}.group-read{width:25px;min-width:25px;text-align:center;font-size:8px;line-height:1.05;color:#65676e;align-self:flex-end;padding-bottom:2px}.group-read b{display:block;margin-top:2px;color:#9a9ba2;font-size:9px;font-weight:700}.group-reply-preview{margin:0 0 5px 5px;padding:6px 8px;border-left:2px solid #85868c;border-radius:6px;background:#151619;color:#8e9097;font-size:9px;max-width:270px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.group-reply-preview strong{display:block;color:#c5c6ca;font-size:9px;margin-bottom:1px}.group-message.mine .group-reply-preview{margin-left:auto;margin-right:5px}.group-reactions{display:flex;flex-wrap:wrap;gap:4px;margin:4px 5px 0}.group-reaction{border:1px solid rgba(255,255,255,.08);background:#151619;color:#ddd;border-radius:10px;padding:3px 6px;font-size:11px;line-height:1;cursor:pointer}.group-reaction.mine{background:#24262a;border-color:rgba(255,255,255,.2)}.group-reaction b{font-size:9px;margin-left:2px;color:#aaa}.group-action-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.34);z-index:90}.group-action-sheet{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(440px,calc(100% - 20px));padding:10px;border:1px solid rgba(255,255,255,.12);border-radius:20px;background:#18191b;box-shadow:0 24px 70px #000d;z-index:100}.group-action-top{display:grid;grid-template-columns:1fr 1fr 42px;gap:6px;margin-bottom:9px}.group-action-top button{border:1px solid rgba(255,255,255,.06);border-radius:12px;background:#222326;color:#e8e8eb;padding:10px 8px;font-size:11px;font-weight:650;cursor:pointer}.group-action-top button:active{background:#303136}.group-action-label{text-align:center;font-size:9px;color:#777980;margin:2px 0 7px}.group-emoji-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:4px;max-height:200px;overflow-y:auto;padding:2px}.group-emoji-grid button{border:0;background:transparent;color:#fff;border-radius:10px;padding:8px 2px;font-size:21px;cursor:pointer;line-height:1}.group-emoji-grid button:hover,.group-emoji-grid button:active{background:#292a2e}.group-signin-button{width:100%;min-height:42px;padding:10px 14px;border:1px solid rgba(255,255,255,.11);border-radius:12px;background:#191a1d;color:#f3f3f5;font:inherit;font-size:12px;font-weight:600;cursor:pointer;text-align:center}.group-signin-button:focus-visible{outline:2px solid #d7d7dc;outline-offset:3px}.group-composer{padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:#111213;border-top:1px solid rgba(255,255,255,.07)}.group-replying{display:flex;align-items:center;gap:9px;padding:8px 11px;margin:0 10px 7px;border:1px solid rgba(255,255,255,.1);border-radius:12px;background:#181a1d;color:#a5a7ae;font-size:10px}.group-replying-mark{width:3px;align-self:stretch;min-height:30px;border-radius:3px;background:#9da0a7;opacity:.8}.group-replying-copy{min-width:0;flex:1}.group-replying-label{display:block;color:#e1e2e5;font-size:10px;font-weight:750;margin-bottom:2px}.group-replying-preview{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#8d9097;font-size:9px}.group-replying-send{color:#74767d;font-size:9px;white-space:nowrap}.group-replying strong{color:#ddd;font-weight:650}.group-replying span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}.group-replying button{border:0;background:none;color:#8b8c92;font-size:17px;cursor:pointer}.group-replying{animation:groupReplyIn .18s cubic-bezier(.22,.9,.24,1)}@keyframes groupReplyIn{from{opacity:0;transform:translateY(5px) scale(.99)}to{opacity:1;transform:none}}.group-composer-inner{display:flex;align-items:flex-end;gap:7px;background:#191a1d;border:1px solid rgba(255,255,255,.09);border-radius:17px;padding:5px 7px}.group-send{width:32px;height:32px;min-width:32px;border:0;border-radius:10px;background:#f1f1f2;color:#111;display:grid;place-items:center;font-size:15px;font-weight:800;cursor:pointer}.group-send:disabled{opacity:.28}.group-input{flex:1;min-height:32px;max-height:110px;resize:none;border:0;outline:0;background:transparent;color:#f3f3f5;font-size:14px;line-height:1.35;padding:7px 2px;font-family:inherit}.group-input::placeholder{color:#6d6f76}.group-count{font-size:8px;color:#5e6067;padding-bottom:6px}.group-error,.group-notice{text-align:center;font-size:10px;padding:6px 8px;background:#17181a;color:#aaa}.group-notice.live-reconnecting{color:#8f9299;background:#151719;border-bottom:1px solid rgba(255,255,255,.05)}.group-error{color:#e09a9a}.group-empty{text-align:center;color:#666870;padding-top:30vh}.group-empty b{display:block;font-size:15px;color:#96979e;margin-top:8px;font-weight:650}.group-empty span{font-size:10px;color:#55575e}@media(max-width:600px){.group-chat-feed{padding:12px 8px 18px}.group-message{max-width:97%;margin-bottom:16px}.group-bubble{max-width:77vw;font-size:14px}.group-avatar{width:34px;height:34px;min-width:34px}.group-action-sheet{bottom:calc(8px + env(safe-area-inset-bottom));padding:9px}.group-emoji-grid{grid-template-columns:repeat(8,1fr);max-height:210px}.group-emoji-grid button{font-size:20px;padding:9px 1px}}
/* Final group chat presentation polish — visual only. */
.group-chat-page{background:radial-gradient(circle at 50% -10%,#17191d 0,#090a0b 38%,#070809 100%)}
.group-chat-shell{width:min(920px,100%);background:linear-gradient(180deg,#111214 0%,#0b0c0e 100%);box-shadow:0 0 0 1px rgba(255,255,255,.04),0 24px 80px rgba(0,0,0,.28)}
.group-chat-header{height:64px;min-height:64px;padding:0 15px;background:rgba(17,18,20,.9);border-bottom-color:rgba(255,255,255,.09);box-shadow:0 8px 28px rgba(0,0,0,.12)}
.group-chat-back{width:36px;height:36px;border-radius:11px;background:#191b1e;border:1px solid rgba(255,255,255,.09)}
.group-chat-title{font-size:15px;font-weight:850;letter-spacing:-.02em}
.group-chat-live{padding:5px 8px;border:1px solid rgba(107,209,138,.14);border-radius:999px;background:rgba(107,209,138,.05);color:#8a9b90}
.group-chat-feed{padding:20px 16px 24px;background:transparent}
.group-message{max-width:88%;margin-bottom:17px}
.group-message.same{margin-bottom:10px}
.group-avatar{width:38px;height:38px;min-width:38px;border-radius:12px;background:linear-gradient(145deg,#2b2d31,#17181a);border-color:rgba(255,255,255,.13);box-shadow:0 5px 18px rgba(0,0,0,.35)}
.group-meta{margin:0 8px 5px;color:#7d8088;font-size:10px}
.group-meta button{color:#d4d5d9;font-weight:750}
.group-bubble{max-width:min(590px,74vw);padding:11px 14px;border-radius:17px 17px 17px 6px;background:#1a1c20;border:1px solid rgba(255,255,255,.06);box-shadow:0 5px 18px rgba(0,0,0,.2);font-size:14px;line-height:1.52}
.group-message.mine .group-bubble{background:#282b30;border-radius:17px 17px 6px 17px;border-color:rgba(255,255,255,.14);box-shadow:0 5px 18px rgba(0,0,0,.2),inset 0 0 0 1px rgba(255,255,255,.035)}.group-message.reply-to-mine .group-reply-preview{border-left-color:#b3b5bc;background:#1c1e22;color:#aeb0b6;box-shadow:inset 0 0 0 1px rgba(255,255,255,.025)}
.group-reply-preview{margin-bottom:6px;padding:7px 9px;border-left-color:#9a9da4;background:#15171a;border-radius:8px;font-size:9px}
.group-reaction{border-color:rgba(255,255,255,.1);background:#14161a;border-radius:999px;padding:4px 7px}
.group-action-backdrop{background:rgba(0,0,0,.52);backdrop-filter:blur(3px)}
.group-action-sheet{width:min(470px,calc(100% - 20px));padding:12px;border-radius:22px;background:#15171a;border-color:rgba(255,255,255,.11);box-shadow:0 28px 90px rgba(0,0,0,.6)}
.group-action-top{gap:7px;margin-bottom:10px}
.group-action-top button{border-radius:13px;background:#202328;padding:11px 9px}
.group-emoji-grid{gap:5px}
.group-emoji-grid button{border-radius:11px;padding:9px 2px}
.group-composer{padding:10px 14px max(10px,env(safe-area-inset-bottom));background:linear-gradient(to top,#101114 72%,rgba(16,17,20,.4),transparent);border-top-color:rgba(255,255,255,.06)}
.group-composer-inner{gap:8px;padding:6px 7px 6px 8px;border-radius:18px;background:#17191c;border-color:rgba(255,255,255,.1);box-shadow:0 12px 34px rgba(0,0,0,.28)}
.group-send{width:36px;height:36px;min-width:36px;border-radius:11px;background:#f4f4f5}
.group-input{min-height:36px;font-size:14px}
.group-count{font-size:8px}
.group-error,.group-notice{padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.05)}
.group-empty{padding-top:28vh}
@media(max-width:600px){
  .group-chat-header{height:60px;min-height:60px;padding:0 10px}
  .group-chat-feed{padding:15px 9px 22px}
  .group-message{max-width:95%;margin-bottom:15px}
  .group-bubble{max-width:78vw;padding:10px 13px;font-size:14px}
  .group-avatar{width:34px;height:34px;min-width:34px;border-radius:11px}
  .group-composer{padding-left:8px;padding-right:8px}
  .group-chat-live{display:flex}
}


/* Group chat v2 visual system */
.group-chat-page{background:#050506}
.group-chat-shell{width:min(960px,100%);background:#0b0c0e;box-shadow:0 0 0 1px rgba(255,255,255,.045)}
.group-chat-header{height:68px;min-height:68px;padding:0 20px;gap:12px;background:linear-gradient(180deg,#151619 0%,#101114 100%);border-bottom:1px solid rgba(255,255,255,.085)}
.group-chat-back{width:40px;height:40px;border-radius:12px;background:#1a1c20;border:1px solid rgba(255,255,255,.09);font-size:25px}
.group-chat-back:hover{background:#22252a}.group-chat-back:active{transform:scale(.95)}
.group-chat-title{font-size:17px;font-weight:750;letter-spacing:-.025em}
.group-chat-live{padding:6px 10px;border-radius:999px;border:1px solid rgba(107,209,138,.16);background:rgba(107,209,138,.045);font-size:10px;font-weight:750}
.group-chat-live i{width:7px;height:7px}
.group-chat-feed{padding:24px 24px 28px;background:#090a0c;scrollbar-color:#292c31 transparent}
.group-chat-feed::-webkit-scrollbar{width:8px}.group-chat-feed::-webkit-scrollbar-thumb{background:#292c31;border-radius:99px}
.group-message{max-width:88%;gap:10px;margin-bottom:18px}
.group-message.same{margin-top:-7px;margin-bottom:9px}.group-message.same .group-avatar{visibility:hidden}
.group-avatar{width:42px;height:42px;min-width:42px;border-radius:14px;background:linear-gradient(145deg,#303238,#17191c);border-color:rgba(255,255,255,.13);box-shadow:0 5px 18px rgba(0,0,0,.34);font-size:13px}
.group-main{max-width:calc(100% - 52px)}
.group-meta{gap:8px;margin:0 9px 6px;color:#777a82;font-size:11px;line-height:1.2}
.group-meta button{color:#d7d8dc;font-weight:700}
.group-bubble{width:fit-content;max-width:min(680px,74vw);padding:11px 15px;border-radius:18px 18px 18px 6px;background:linear-gradient(145deg,#191b1f,#15171a);border:1px solid rgba(255,255,255,.065);color:#f0f0f2;font-size:15px;line-height:1.52;letter-spacing:-.005em;box-shadow:0 4px 16px rgba(0,0,0,.18);white-space:pre-wrap;user-select:text;-webkit-user-select:text}
.group-message.mine .group-bubble{background:linear-gradient(145deg,#292c31,#222428);border-color:rgba(255,255,255,.13);border-radius:18px 18px 6px 18px;box-shadow:0 5px 18px rgba(0,0,0,.22),inset 0 0 0 1px rgba(255,255,255,.025)}
.group-read{width:28px;min-width:28px;font-size:9px}.group-read b{font-size:9px}
.group-reply-preview{margin:0 0 6px 6px;padding:8px 10px;border-left:3px solid #858991;border-radius:9px;background:#111317;color:#9699a1;font-size:11px;line-height:1.35;max-width:340px}
.group-reply-preview strong{color:#d2d3d7;font-size:10px}.group-message.mine .group-reply-preview{margin-left:auto;margin-right:6px;border-left-color:#b4b6bc;background:#1b1e22}
.group-reactions{gap:5px;margin:5px 6px 0}.group-reaction{padding:5px 8px;font-size:12px;border-radius:999px}
.group-reaction:hover{background:#1d2025}.group-reaction:active{transform:scale(.96)}
.group-action-backdrop{background:rgba(0,0,0,.58);backdrop-filter:blur(5px)}
.group-action-sheet{width:min(500px,calc(100% - 24px));padding:14px;border-radius:24px;background:#141619;border-color:rgba(255,255,255,.12);box-shadow:0 28px 90px rgba(0,0,0,.62)}
.group-action-top{gap:8px;margin-bottom:12px}.group-action-top button{min-height:42px;border-radius:13px;background:#202328;font-size:12px}
.group-action-label{font-size:10px;margin:2px 0 9px}.group-emoji-grid{gap:4px;max-height:220px}.group-emoji-grid button{border-radius:12px;padding:10px 2px;font-size:22px}
.group-composer{padding:12px 18px max(12px,env(safe-area-inset-bottom));background:linear-gradient(to top,#0d0f12 72%,rgba(13,15,18,.55),transparent);border-top-color:rgba(255,255,255,.065)}
.group-composer-inner{gap:9px;border-radius:20px;padding:7px 8px 7px 11px;background:#15171a;border-color:rgba(255,255,255,.11);box-shadow:0 10px 30px rgba(0,0,0,.28)}
.group-send{width:38px;height:38px;min-width:38px;border-radius:12px}.group-send:not(:disabled):active{transform:scale(.94)}
.group-input{min-height:38px;max-height:128px;font-size:15px;line-height:1.42;padding:8px 2px}.group-count{font-size:10px;padding-bottom:8px}
.group-error,.group-notice{font-size:11px;line-height:1.4;padding:8px 10px}.group-empty b{font-size:17px}.group-empty span{font-size:12px}
.group-replying{gap:10px;padding:10px 12px;margin:0 12px 8px;border-radius:14px;font-size:11px}
.group-replying-label{font-size:11px}.group-replying-preview{font-size:10px}.group-replying-send{font-size:10px}
@media(max-width:700px){
 .group-chat-header{height:62px;min-height:62px;padding:0 11px;gap:9px}.group-chat-back{width:38px;height:38px;border-radius:11px}.group-chat-title{font-size:16px}
 .group-chat-feed{padding:16px 10px 22px}.group-message{max-width:96%;gap:8px;margin-bottom:16px}.group-message.same{margin-bottom:8px}
 .group-avatar{width:35px;height:35px;min-width:35px;border-radius:11px}.group-main{max-width:calc(100% - 43px)}
 .group-meta{font-size:10px;margin:0 7px 5px}.group-bubble{max-width:78vw;padding:10px 13px;border-radius:16px 16px 16px 5px;font-size:15px;line-height:1.5}.group-message.mine .group-bubble{border-radius:16px 16px 5px 16px}
 .group-reply-preview{max-width:72vw;font-size:10px}.group-composer{padding-left:8px;padding-right:8px}.group-composer-inner{border-radius:19px}
 .group-action-sheet{bottom:calc(8px + env(safe-area-inset-bottom));padding:11px;border-radius:22px}.group-emoji-grid{max-height:240px}.group-emoji-grid button{font-size:21px}
 .group-replying{margin-left:8px;margin-right:8px}
}
@media(min-width:1100px){.group-chat-feed{padding-left:32px;padding-right:32px}}

/* Group chat v3 — refined messaging UI */
.group-chat-page{background:#050505}
.group-chat-shell{width:min(1040px,100%);background:#0b0c0f}
.group-chat-header{height:72px;min-height:72px;padding:0 22px;gap:12px;background:#101114;border-bottom:1px solid rgba(255,255,255,.08)}
.group-chat-back{width:42px;height:42px;border-radius:13px;background:#181a1e;font-size:25px;transition:background .15s,transform .15s}
.group-chat-title{font-size:18px;font-weight:750;letter-spacing:-.03em}
.group-chat-live{padding:6px 10px;font-size:10px;letter-spacing:.04em}
.group-chat-feed{padding:28px 28px 34px;background:#090a0d}
.group-message{max-width:86%;gap:10px;margin-bottom:20px}
.group-message.same{margin-top:-9px;margin-bottom:10px}
.group-avatar{width:40px;height:40px;min-width:40px;border-radius:13px}
.group-main{max-width:calc(100% - 50px)}
.group-meta{gap:8px;margin:0 8px 6px;font-size:11px;line-height:16px}
.group-bubble{max-width:min(650px,72vw);padding:12px 15px;border-radius:18px 18px 18px 7px;background:#17191d;border:1px solid rgba(255,255,255,.07);font-size:15px;line-height:1.55;letter-spacing:0;box-shadow:0 3px 14px rgba(0,0,0,.16)}
.group-message.mine .group-bubble{background:#25282d;border-radius:18px 18px 7px 18px;border-color:rgba(255,255,255,.13)}
.group-read{font-size:9px;opacity:.8}.group-read b{font-size:9px}
.group-reply-preview{padding:8px 10px;margin:0 0 7px 6px;border-left-width:3px;border-radius:9px;font-size:11px;line-height:1.4;max-width:360px}
.group-reply-preview strong{font-size:10px}
.group-reactions{gap:5px;margin:6px 6px 0}.group-reaction{padding:5px 8px;border-radius:999px;font-size:12px;min-height:28px}
.group-composer{padding:13px 20px max(13px,env(safe-area-inset-bottom));background:#0e1013}
.group-composer-inner{gap:9px;min-height:52px;padding:6px 7px 6px 12px;border-radius:20px;background:#17191c;border-color:rgba(255,255,255,.11)}
.group-input{min-height:38px;max-height:132px;font-size:15px;line-height:1.5;padding:8px 2px}
.group-send{width:38px;height:38px;min-width:38px;border-radius:12px;font-size:15px}
.group-count{font-size:10px;padding-bottom:8px}
.group-replying{padding:10px 12px;margin:0 14px 8px;border-radius:14px}
.group-replying-label{font-size:11px}.group-replying-preview{font-size:10px}
.group-action-sheet{width:min(500px,calc(100% - 24px));padding:14px;border-radius:24px;background:#15171a}
.group-action-top button{min-height:44px;font-size:13px;border-radius:14px}.group-action-label{font-size:10px}
.group-emoji-grid button{min-height:44px;font-size:22px}
@media(max-width:700px){
 .group-chat-header{height:62px;min-height:62px;padding:0 11px}.group-chat-title{font-size:16px}
 .group-chat-feed{padding:17px 9px 22px}.group-message{max-width:96%;gap:8px;margin-bottom:16px}.group-message.same{margin-bottom:8px}
 .group-avatar{width:36px;height:36px;min-width:36px;border-radius:11px}.group-main{max-width:calc(100% - 44px)}
 .group-meta{font-size:10px;margin-bottom:5px}.group-bubble{max-width:79vw;padding:10px 13px;font-size:15px;line-height:1.5}
 .group-reply-preview{max-width:73vw}.group-composer{padding:9px 8px max(9px,env(safe-area-inset-bottom))}
 .group-composer-inner{min-height:50px;border-radius:19px}.group-input{font-size:15px}
}
@media(min-width:1200px){.group-chat-feed{padding-left:40px;padding-right:40px}}
/* Requested messaging UX refinements */
.group-chat-title{font-size:15px!important}
.group-chat-feed{min-height:0;overflow-anchor:auto}
.group-composer{flex:0 0 auto}
.group-online{margin-left:auto;display:flex;align-items:center;gap:5px;font-size:10px;color:#8d9098;white-space:nowrap}
.group-online i{width:6px;height:6px;border-radius:50%;background:#6bd18a;box-shadow:0 0 7px #6bd18a55}
.group-new-messages{position:absolute;right:18px;bottom:88px;z-index:25;border:1px solid rgba(255,255,255,.12);border-radius:999px;background:#202328;color:#f4f4f5;padding:9px 13px;font:650 11px/1 Poppins,sans-serif;box-shadow:0 10px 30px #0008;cursor:pointer}
.group-new-messages b{font-size:10px;margin-right:4px}
.group-time-open{color:#c4c6cc!important}
.group-reply-preview.jumpable{cursor:pointer;transition:background .15s,transform .15s}
.group-reply-preview.jumpable:active{transform:scale(.985);background:#1b1d21}
@media(max-width:700px){.group-chat-title{font-size:14px!important}.group-chat-header{height:58px;min-height:58px}.group-new-messages{right:12px;bottom:82px;padding:8px 11px}.group-input{scroll-margin-bottom:12px}}

/* Explicit theme contract: keep Light Mode white, with the feed as the page-level neutral surface. */
html[data-theme="light"] .group-chat-page,
html[data-theme="light"] .group-chat-shell,
html[data-theme="light"] .group-chat-header,
html[data-theme="light"] .group-composer{
  background:#fff!important;color:#111!important;background-image:none!important;
}
html[data-theme="light"] .group-chat-feed{
  background:#f7f7f5!important;color:#111!important;background-image:none!important;
}
html[data-theme="light"] .group-chat-header{border-bottom-color:#dedede!important}
html[data-theme="light"] .group-chat-back,
html[data-theme="light"] .group-action-sheet,
html[data-theme="light"] .group-action-top button,
html[data-theme="light"] .group-composer-inner,
html[data-theme="light"] .group-replying,
html[data-theme="light"] .group-reaction,
html[data-theme="light"] .group-reply-preview,
html[data-theme="light"] .group-reaction-picker{
  background:#fff!important;
  color:#111!important;
  border-color:#dedede!important;
  box-shadow:none!important;
}
html[data-theme="light"] .group-message .group-bubble,
html[data-theme="light"] .group-message.mine .group-bubble{
  background:#fff!important;
  color:#111!important;
  border:1px solid #dedede!important;
  box-shadow:none!important;
}
html[data-theme="light"] .group-avatar{
  width:34px!important;height:34px!important;min-width:34px!important;
  background:#f1f1ee!important;color:#111!important;border-color:#d9d9d6!important;box-shadow:none!important;
}
html[data-theme="light"] .group-message .group-meta,
html[data-theme="light"] .group-message .group-meta button,
html[data-theme="light"] .group-message .group-read,
html[data-theme="light"] .group-count,
html[data-theme="light"] .group-empty,
html[data-theme="light"] .group-action-label{
  color:#666!important;
}
html[data-theme="light"] .group-message .group-meta button{font-size:9px!important}
html[data-theme="light"] .group-input{color:#111!important;font-size:13.5px!important}
html[data-theme="light"] .group-input::placeholder{color:#666!important;opacity:1!important}
html[data-theme="light"] .group-send{background:#111!important;color:#fff!important}
html[data-theme="light"] .group-reply-preview strong{color:#111!important}
html[data-theme="light"] .group-new-messages{background:#111!important;color:#fff!important;border-color:#111!important}
html[data-theme="light"] .group-chat-title{font-size:14.5px!important}
html[data-theme="light"] .group-bubble{font-size:13.5px!important;line-height:1.48!important}
html[data-theme="dark"] .group-chat-page,
html[data-theme="dark"] .group-chat-shell,
html[data-theme="dark"] .group-chat-header,
html[data-theme="dark"] .group-chat-feed,
html[data-theme="dark"] .group-composer{
  background:#000!important;color:#fff!important;
}
html[data-theme="dark"] .group-input{color:#fff!important;}
.group-chat-feed,.group-message { user-select:auto;-webkit-user-select:auto; }

/* Group Chat final visual authority — monochrome, theme-aware, responsive. */
.group-chat-page{
  background:#050505!important;
  color:#111!important;
  font-family:inherit!important;
}
.group-chat-shell{
  width:min(1040px,100%)!important;
  background:#fff!important;
  color:#111!important;
  box-shadow:0 0 0 1px #dedede!important;
}
.group-chat-header{
  height:64px!important;
  min-height:64px!important;
  padding:0 18px!important;
  gap:10px!important;
  background:#fff!important;
  border-bottom:1px solid #e5e5e5!important;
  box-shadow:none!important;
}
.group-chat-back{
  width:38px!important;
  height:38px!important;
  flex:0 0 38px!important;
  border:1px solid #dedede!important;
  border-radius:11px!important;
  background:#f7f7f7!important;
  color:#111!important;
  font-size:23px!important;
  transition:background .15s ease,transform .15s ease,border-color .15s ease!important;
}
.group-chat-back:hover{background:#eeeeee!important;border-color:#cfcfcf!important}
.group-chat-back:active{transform:scale(.96)!important}
.group-chat-title{
  color:#111!important;
  font-size:16px!important;
  font-weight:800!important;
  letter-spacing:-.02em!important;
}
.group-chat-live{
  margin-left:auto!important;
  padding:5px 8px!important;
  border:1px solid #d8e6dc!important;
  border-radius:999px!important;
  background:#f6faf7!important;
  color:#477056!important;
  font-size:9px!important;
  font-weight:800!important;
}
.group-chat-live i{
  width:6px!important;
  height:6px!important;
  background:#4f9a67!important;
  box-shadow:none!important;
}
.group-chat-live.offline{
  border-color:#dedede!important;
  background:#f7f7f7!important;
  color:#777!important;
}
.group-chat-live.offline i{background:#999!important;box-shadow:none!important}
.group-chat-feed{
  background:#fafafa!important;
  padding:20px 18px 24px!important;
  scrollbar-color:#cfcfcf transparent!important;
}
.group-chat-feed::-webkit-scrollbar-thumb{background:#cfcfcf!important}
.group-message{max-width:86%!important;gap:9px!important;margin-bottom:17px!important}
.group-message.same{margin-bottom:9px!important}
.group-avatar{
  width:38px!important;
  height:38px!important;
  min-width:38px!important;
  border-radius:12px!important;
  background:#f0f0f0!important;
  border:1px solid #dcdcdc!important;
  color:#333!important;
  box-shadow:none!important;
}
.group-meta{
  gap:7px!important;
  margin:0 8px 5px!important;
  color:#767676!important;
  font-size:10px!important;
}
.group-meta button{color:#242424!important;font-weight:700!important}
.group-bubble{
  max-width:min(650px,74vw)!important;
  padding:10px 13px!important;
  border-radius:16px 16px 16px 5px!important;
  background:#fff!important;
  border:1px solid #dfdfdf!important;
  color:#171717!important;
  box-shadow:0 2px 8px rgb(0 0 0 / .035)!important;
  font-size:14px!important;
  line-height:1.5!important;
}
.group-message.mine .group-bubble{
  background:#111!important;
  border-color:#111!important;
  color:#fff!important;
  box-shadow:none!important;
  border-radius:16px 16px 5px 16px!important;
}
.group-read{color:#9a9a9a!important}
.group-read b{color:#666!important}
.group-reply-preview{
  background:#f3f3f3!important;
  border-left-color:#222!important;
  color:#777!important;
  border-radius:8px!important;
}
.group-reply-preview strong{color:#222!important}
.group-message.mine .group-reply-preview{
  background:#ececec!important;
  border-left-color:#111!important;
}
.group-reactions{gap:4px!important;margin:5px 5px 0!important}
.group-reaction{
  min-height:28px!important;
  padding:4px 7px!important;
  border:1px solid #dedede!important;
  background:#fff!important;
  color:#222!important;
  box-shadow:none!important;
}
.group-reaction.mine{background:#f0f0f0!important;border-color:#bdbdbd!important}
.group-reaction:hover{background:#f4f4f4!important}
.group-action-backdrop{background:rgb(0 0 0 / .38)!important;backdrop-filter:blur(3px)!important}
.group-action-sheet{
  width:min(500px,calc(100% - 24px))!important;
  padding:12px!important;
  border:1px solid #dedede!important;
  border-radius:18px!important;
  background:#fff!important;
  color:#111!important;
  box-shadow:0 20px 55px rgb(0 0 0 / .18)!important;
}
.group-action-top{gap:7px!important;margin-bottom:10px!important}
.group-action-top button{
  min-height:42px!important;
  border:1px solid #dedede!important;
  border-radius:11px!important;
  background:#f7f7f7!important;
  color:#111!important;
}
.group-action-top button:active{background:#ededed!important}
.group-action-label{color:#777!important}
.group-emoji-grid{gap:4px!important}
.group-emoji-grid button{color:#111!important;border-radius:10px!important}
.group-emoji-grid button:hover,.group-emoji-grid button:active{background:#f1f1f1!important}
.group-replying{
  background:#fff!important;
  border-color:#dedede!important;
  color:#777!important;
  box-shadow:none!important;
}
.group-replying-mark{background:#111!important}
.group-replying-label{color:#222!important}
.group-replying-preview{color:#777!important}
.group-replying-send{color:#777!important}
.group-replying button{color:#555!important}
.group-composer{
  background:#fff!important;
  border-top:1px solid #e5e5e5!important;
  padding:10px 14px max(10px,env(safe-area-inset-bottom))!important;
}
.group-composer-inner{
  min-height:48px!important;
  background:#f7f7f7!important;
  border:1px solid #dcdcdc!important;
  border-radius:16px!important;
  padding:5px 6px 5px 10px!important;
  box-shadow:none!important;
}
.group-input{
  color:#111!important;
  font-size:14px!important;
  min-height:34px!important;
}
.group-input::placeholder{color:#8a8a8a!important}
.group-send{
  width:36px!important;
  height:36px!important;
  min-width:36px!important;
  border-radius:10px!important;
  background:#111!important;
  color:#fff!important;
}
.group-send:disabled{background:#cfcfcf!important;color:#fff!important;opacity:1!important}
.group-count{color:#888!important}
.group-error,.group-notice{
  background:#f7f7f7!important;
  color:#666!important;
  border-bottom:1px solid #e5e5e5!important;
}
.group-error{color:#b42318!important}
.group-empty{color:#777!important}
.group-empty b{color:#222!important}
.group-empty span{color:#888!important}
.group-new-messages{
  border:1px solid #d8d8d8!important;
  background:#fff!important;
  color:#111!important;
  box-shadow:0 6px 18px rgb(0 0 0 / .12)!important;
}

/* Dark mode — same geometry, inverted surfaces. */
html[data-theme="dark"] .group-chat-page{background:#000!important;color:#fff!important}
html[data-theme="dark"] .group-chat-shell{background:#030303!important;color:#fff!important;box-shadow:0 0 0 1px #202020!important}
html[data-theme="dark"] .group-chat-header{background:#050505!important;border-bottom-color:#202020!important}
html[data-theme="dark"] .group-chat-back{background:#0d0d0d!important;border-color:#292929!important;color:#fff!important}
html[data-theme="dark"] .group-chat-back:hover{background:#151515!important;border-color:#3a3a3a!important}
html[data-theme="dark"] .group-chat-title{color:#fff!important}
html[data-theme="dark"] .group-chat-live{background:#0a120d!important;border-color:#24392b!important;color:#8fb29a!important}
html[data-theme="dark"] .group-chat-live.offline{background:#0b0b0b!important;border-color:#292929!important;color:#999!important}
html[data-theme="dark"] .group-chat-feed{background:#000!important;scrollbar-color:#292929 transparent!important}
html[data-theme="dark"] .group-chat-feed::-webkit-scrollbar-thumb{background:#292929!important}
html[data-theme="dark"] .group-avatar{background:#111!important;border-color:#292929!important;color:#ddd!important}
html[data-theme="dark"] .group-meta{color:#777!important}
html[data-theme="dark"] .group-meta button{color:#ddd!important}
html[data-theme="dark"] .group-bubble{background:#0d0d0d!important;border-color:#242424!important;color:#f2f2f2!important;box-shadow:none!important}
html[data-theme="dark"] .group-message.mine .group-bubble{background:#fff!important;border-color:#fff!important;color:#000!important}
html[data-theme="dark"] .group-read{color:#777!important}
html[data-theme="dark"] .group-read b{color:#b0b0b0!important}
html[data-theme="dark"] .group-reply-preview{background:#0d0d0d!important;border-left-color:#aaa!important;color:#999!important}
html[data-theme="dark"] .group-reply-preview strong{color:#eee!important}
html[data-theme="dark"] .group-message.mine .group-reply-preview{background:#171717!important;border-left-color:#fff!important}
html[data-theme="dark"] .group-reaction{background:#0b0b0b!important;border-color:#292929!important;color:#eee!important}
html[data-theme="dark"] .group-reaction.mine{background:#181818!important;border-color:#444!important}
html[data-theme="dark"] .group-action-backdrop{background:rgb(0 0 0 / .62)!important}
html[data-theme="dark"] .group-action-sheet{background:#090909!important;color:#fff!important;border-color:#292929!important;box-shadow:0 24px 70px rgb(0 0 0 / .55)!important}
html[data-theme="dark"] .group-action-top button{background:#121212!important;border-color:#2b2b2b!important;color:#fff!important}
html[data-theme="dark"] .group-action-top button:active{background:#1b1b1b!important}
html[data-theme="dark"] .group-action-label{color:#999!important}
html[data-theme="dark"] .group-emoji-grid button{color:#fff!important}
html[data-theme="dark"] .group-emoji-grid button:hover,html[data-theme="dark"] .group-emoji-grid button:active{background:#171717!important}
html[data-theme="dark"] .group-replying{background:#090909!important;border-color:#292929!important;color:#aaa!important}
html[data-theme="dark"] .group-replying-mark{background:#fff!important}
html[data-theme="dark"] .group-replying-label{color:#fff!important}
html[data-theme="dark"] .group-replying-preview{color:#999!important}
html[data-theme="dark"] .group-replying-send{color:#999!important}
html[data-theme="dark"] .group-replying button{color:#aaa!important}
html[data-theme="dark"] .group-composer{background:#050505!important;border-top-color:#202020!important}
html[data-theme="dark"] .group-composer-inner{background:#0d0d0d!important;border-color:#292929!important}
html[data-theme="dark"] .group-input{color:#fff!important}
html[data-theme="dark"] .group-input::placeholder{color:#707070!important}
html[data-theme="dark"] .group-send{background:#fff!important;color:#000!important}
html[data-theme="dark"] .group-send:disabled{background:#2d2d2d!important;color:#777!important}
html[data-theme="dark"] .group-count{color:#777!important}
html[data-theme="dark"] .group-error,html[data-theme="dark"] .group-notice{background:#0a0a0a!important;color:#999!important;border-bottom-color:#202020!important}
html[data-theme="dark"] .group-error{color:#f87171!important}
html[data-theme="dark"] .group-empty b{color:#eee!important}
html[data-theme="dark"] .group-empty span{color:#777!important}
html[data-theme="dark"] .group-new-messages{background:#0d0d0d!important;border-color:#292929!important;color:#fff!important;box-shadow:0 8px 20px rgb(0 0 0 / .3)!important}

/* Mobile tuning */
@media(max-width:700px){
  .group-chat-header{height:58px!important;min-height:58px!important;padding:0 10px!important}
  .group-chat-title{font-size:15px!important}
  .group-chat-live{font-size:8px!important;padding:4px 7px!important}
  .group-chat-feed{padding:14px 9px 18px!important}
  .group-message{max-width:96%!important;margin-bottom:14px!important}
  .group-avatar{width:34px!important;height:34px!important;min-width:34px!important;border-radius:11px!important}
  .group-bubble{max-width:78vw!important;padding:9px 12px!important;font-size:14px!important}
  .group-meta{font-size:9px!important;margin:0 6px 4px!important}
  .group-composer{padding-left:8px!important;padding-right:8px!important}
  .group-composer-inner{min-height:46px!important;border-radius:15px!important}
  .group-input{font-size:14px!important;min-height:32px!important}
  .group-send{width:34px!important;height:34px!important;min-width:34px!important;border-radius:9px!important}
  .group-action-sheet{width:calc(100% - 16px)!important;border-radius:17px!important}
}
@media(prefers-reduced-motion:reduce){
  .group-chat-page *{transition:none!important;animation:none!important}
}
`;
const nameOf=(p,id,user)=>p?.display_name||p?.username||(id===user?.id?'You':'Reader');
const ago=v=>{const m=Math.floor(Math.max(0,Date.now()-new Date(v).getTime())/60000);if(m<1)return'now';if(m<60)return`${m}m`;const h=Math.floor(m/60);if(h<24)return`${h}h`;return`${Math.floor(h/24)}d`};

export default function GroupChat(){
 const[route,setRoute]=useState(getSiteRoute()),[user,setUser]=useState(null),[messages,setMessages]=useState([]),[profiles,setProfiles]=useState({}),[likes,setLikes]=useState({}),[reactions,setReactions]=useState({}),[reads,setReads]=useState({}),[text,setText]=useState(''),[reply,setReply]=useState(null),[loading,setLoading]=useState(true),[sending,setSending]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[live,setLive]=useState(false),[action,setAction]=useState(null),[cooldown,setCooldown]=useState(0),[newCount,setNewCount]=useState(0),[openTime,setOpenTime]=useState(null);
 const feed=useRef(null),press=useRef(null),gesture=useRef(null),lastTap=useRef({id:null,time:0}),bottom=useRef(true),readObs=useRef(null),inputRef=useRef(null);const[swipe,setSwipe]=useState(null),[replyTargets,setReplyTargets]=useState({});
 useEffect(()=>{const h=()=>setRoute(getSiteRoute());addEventListener('hashchange',h);addEventListener('popstate',h);supabase.auth.getSession().then(({data})=>setUser(data?.session?.user||null));const auth=supabase.auth.onAuthStateChange((_e,s)=>setUser(s?.user||null));return()=>{removeEventListener('hashchange',h);removeEventListener('popstate',h);auth.data?.subscription?.unsubscribe();clearTimeout(press.current)}},[]);
 const loadProfiles=async ids=>{const unique=[...new Set((ids||[]).filter(Boolean))];if(!unique.length)return;const{data}=await supabase.from('profiles').select('id,username,display_name,avatar_url').in('id',unique);if(data?.length)setProfiles(prev=>{const next={...prev};data.forEach(p=>next[p.id]=p);return next})};
 const load=async(initial=true)=>{if(initial)setLoading(true);setError('');const{data,error:e}=await supabase.from('group_chat_messages').select('id,user_id,content,created_at,reply_to_message_id').order('created_at',{ascending:false}).limit(LIMIT);if(e){setError(e.message);if(initial)setLoading(false);return}const list=[...(data||[])].reverse();setMessages(prev=>{const same=prev.length===list.length&&prev.every((m,i)=>m.id===list[i]?.id&&m.content===list[i]?.content&&m.created_at===list[i]?.created_at&&m.reply_to_message_id===list[i]?.reply_to_message_id);return same?prev:list});await loadProfiles(list.map(m=>m.user_id));const ids=list.map(m=>m.id);if(ids.length){const[l,r,rr]=await Promise.all([supabase.from('group_chat_likes').select('message_id,user_id').in('message_id',ids),supabase.from('group_chat_reactions').select('id,message_id,user_id,reaction').in('message_id',ids),supabase.from('group_chat_reads').select('message_id,user_id').in('message_id',ids)]);const lm={};(l.data||[]).forEach(x=>(lm[x.message_id]??=[]).push(x.user_id));setLikes(lm);const rm={};(r.data||[]).forEach(x=>(rm[x.message_id]??=[]).push(x));setReactions(rm);const readm={};(rr.data||[]).forEach(x=>(readm[x.message_id]??=new Set()).add(x.user_id));setReads(readm)}if(initial)setLoading(false)};
 useEffect(()=>{const missing=[...new Set(messages.map(m=>m.reply_to_message_id).filter(Boolean))].filter(id=>!messages.some(m=>m.id===id)&&!replyTargets[id]);if(!missing.length)return;let alive=true;(async()=>{const{data}=await supabase.from('group_chat_messages').select('id,user_id,content,created_at,reply_to_message_id').in('id',missing);if(!alive||!data?.length)return;setReplyTargets(prev=>{const next={...prev};data.forEach(m=>{next[m.id]=m});return next});await loadProfiles(data.map(m=>m.user_id))})();return()=>{alive=false}},[messages,replyTargets]);
 useEffect(()=>{if(route!=='group-chat')return;let alive=true;let channel=null;let reconnectTimer=null;let reconnecting=false;let channelSeq=0;
 const clearReconnect=()=>{clearTimeout(reconnectTimer);reconnectTimer=null};
 const scheduleReconnect=()=>{if(!alive||reconnecting)return;reconnecting=true;setLive(false);setNotice('Connection interrupted. Reconnecting…');clearReconnect();reconnectTimer=setTimeout(async()=>{if(!alive)return;reconnecting=false;const old=channel;channel=null;if(old)await supabase.removeChannel(old);await load(false);subscribe()},1500)};
 const subscribe=()=>{if(!alive)return;clearReconnect();const current=++channelSeq;const name='atma-rekha-group-chat-'+current;channel=supabase.channel(name,{config:{presence:{key:user?.id||undefined}}});
  const updatePresence=()=>{const state=channel.presenceState()||{};const ids=new Set();Object.values(state).forEach(list=>(list||[]).forEach(item=>{if(item?.userId)ids.add(item.userId)}));setOnlineCount(ids.size)};
  channel.on('presence',{event:'sync'},updatePresence);
  channel.on('presence',{event:'join'},updatePresence);
  channel.on('presence',{event:'leave'},updatePresence);
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'group_chat_messages'},async p=>{if(!alive||!p.new?.id)return;setMessages(prev=>{if(prev.some(m=>m.id===p.new.id))return prev;if(!bottom.current&&p.new.user_id!==user?.id)setNewCount(n=>n+1);return [...prev,p.new].slice(-LIMIT)});await loadProfiles([p.new.user_id])});
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'group_chat_likes'},p=>{if(alive&&p.new?.message_id)setLikes(prev=>({...prev,[p.new.message_id]:[...new Set([...(prev[p.new.message_id]||[]),p.new.user_id])]}))});
  channel.on('postgres_changes',{event:'DELETE',schema:'public',table:'group_chat_likes'},p=>{if(alive&&p.old?.message_id)setLikes(prev=>({...prev,[p.old.message_id]:(prev[p.old.message_id]||[]).filter(id=>id!==p.old.user_id)}))});
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'group_chat_reactions'},p=>{if(alive&&p.new?.message_id)setReactions(prev=>({...prev,[p.new.message_id]:[...(prev[p.new.message_id]||[]).filter(r=>r.id!==p.new.id),p.new]}))});
  channel.on('postgres_changes',{event:'DELETE',schema:'public',table:'group_chat_reactions'},p=>{if(alive&&p.old?.message_id)setReactions(prev=>({...prev,[p.old.message_id]:(prev[p.old.message_id]||[]).filter(r=>r.id!==p.old.id)}))});
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'group_chat_reads'},p=>{if(alive&&p.new?.message_id)setReads(prev=>({...prev,[p.new.message_id]:new Set([...(prev[p.new.message_id]||[]),p.new.user_id])}))});
  channel.subscribe(async status=>{if(!alive||current!==channelSeq)return;if(status==='SUBSCRIBED'){reconnecting=false;setLive(true);setNotice('');updatePresence();if(user)await channel.track({userId:user.id,online_at:new Date().toISOString()});await load(false);return}if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED')scheduleReconnect()});
 };
 const onOnline=()=>{if(!live||reconnecting)scheduleReconnect()};
 const onVisibility=()=>{if(document.visibilityState==='visible'&&!live)scheduleReconnect()};
 load();subscribe();addEventListener('online',onOnline);document.addEventListener('visibilitychange',onVisibility);
 const poll=setInterval(()=>{if(alive)load(false)},5000);
 return()=>{alive=false;clearTimeout(press.current);clearReconnect();clearInterval(poll);removeEventListener('online',onOnline);document.removeEventListener('visibilitychange',onVisibility);if(channel)supabase.removeChannel(channel)}
},[route,user]);
 useEffect(()=>{const el=feed.current;if(!el)return;const onScroll=()=>{bottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<110;if(bottom.current)setNewCount(0)};el.addEventListener('scroll',onScroll,{passive:true});onScroll();return()=>el.removeEventListener('scroll',onScroll)},[]);
 useEffect(()=>{const vv=window.visualViewport;if(!vv)return;const sync=()=>{if(document.activeElement===inputRef.current)requestAnimationFrame(()=>feed.current?.scrollTo({top:feed.current.scrollHeight,behavior:'smooth'}))};vv.addEventListener('resize',sync);vv.addEventListener('scroll',sync);return()=>{vv.removeEventListener('resize',sync);vv.removeEventListener('scroll',sync)}},[]);
 useEffect(()=>{if(bottom.current)requestAnimationFrame(()=>feed.current?.scrollTo({top:feed.current.scrollHeight,behavior:'smooth'}))},[messages.length]);
 const scrollBottom=(behavior='smooth')=>{setNewCount(0);bottom.current=true;feed.current?.scrollTo({top:feed.current.scrollHeight,behavior})};
 const scrollToMessage=async id=>{setAction(null);let el=Array.from(feed.current?.querySelectorAll('[data-message]')||[]).find(node=>node.dataset.message===id);if(!el){let target=messages.find(m=>m.id===id)||replyTargets[id];if(!target){const{data,error:e}=await supabase.from('group_chat_messages').select('id,user_id,content,created_at,reply_to_message_id').eq('id',id).maybeSingle();if(e||!data){setNotice('Original message is no longer available.');return}target=data;setReplyTargets(prev=>({...prev,[id]:data}));await loadProfiles([data.user_id])}setMessages(prev=>prev.some(m=>m.id===id)?prev:[...prev,target].sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)));requestAnimationFrame(()=>setTimeout(()=>scrollToMessage(id),0));return}el.scrollIntoView({behavior:'smooth',block:'center'});if(el.animate)el.animate([{backgroundColor:'rgba(255,255,255,.12)'},{backgroundColor:'transparent'}],{duration:650,easing:'ease-out'});};
 const exactTime=v=>new Date(v).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
 useEffect(()=>{if(!cooldown)return;const t=setInterval(()=>setCooldown(v=>Math.max(0,v-100)),100);return()=>clearInterval(t)},[cooldown]);
 const markRead=async id=>{if(!user||reads[id]?.has(user.id))return;const{error:e}=await supabase.from('group_chat_reads').upsert({message_id:id,user_id:user.id},{onConflict:'message_id,user_id'});if(!e)setReads(prev=>({...prev,[id]:new Set([...(prev[id]||[]),user.id])}))};
 useEffect(()=>{if(route!=='#group-chat'||!user||!feed.current)return;readObs.current?.disconnect();const obs=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting)markRead(e.target.dataset.message)}),{root:feed.current,threshold:.65});feed.current.querySelectorAll('[data-message]').forEach(el=>obs.observe(el));readObs.current=obs;return()=>obs.disconnect()},[messages,user,route]);
 const promptSignIn=action=>{setNotice(`Sign in to ${action}.`);window.dispatchEvent(new CustomEvent('atma-open-auth',{detail:{mode:'login'}}))};const send=async()=>{if(!user){promptSignIn('chat');return}const content=text.trim();if(!content||sending)return;if(cooldown){setNotice(`Wait ${Math.ceil(cooldown/1000)}s`);return}setSending(true);setError('');const{data:row,error:e}=await supabase.from('group_chat_messages').insert({user_id:user.id,content,reply_to_message_id:reply?.id||null}).select('id,user_id,content,created_at,reply_to_message_id').single();if(e){setError(e.message);setSending(false);return}setMessages(prev=>prev.some(m=>m.id===row.id)?prev:[...prev,row].slice(-LIMIT));setText('');setReply(null);setCooldown(SEND_GAP);setProfiles(prev=>prev[user.id]?prev:{...prev,[user.id]:{id:user.id,display_name:user.user_metadata?.display_name||user.user_metadata?.name||'You',avatar_url:user.user_metadata?.avatar_url||null}});requestAnimationFrame(()=>scrollBottom());setSending(false);supabase.functions.invoke('send-reader-event-notification',{body:{eventType:'group_chat',eventId:row.id}}).then(({error:notificationError})=>{if(notificationError)console.warn('Group chat notification could not be sent.')}).catch(()=>console.warn('Group chat notification could not be sent.'))};
 const like=async id=>{if(!user){promptSignIn('like messages');return}const own=(likes[id]||[]).includes(user.id);setLikes(prev=>({...prev,[id]:own?(prev[id]||[]).filter(v=>v!==user.id):[...(prev[id]||[]),user.id]}));const result=own?await supabase.from('group_chat_likes').delete().eq('message_id',id).eq('user_id',user.id):await supabase.from('group_chat_likes').insert({message_id:id,user_id:user.id});if(result.error){setLikes(prev=>({...prev,[id]:own?[...(prev[id]||[]),user.id]:(prev[id]||[]).filter(v=>v!==user.id)}));setError(result.error.message)}};
 const react=async(id,emoji)=>{if(!user){promptSignIn('react');return}const own=(reactions[id]||[]).find(r=>r.user_id===user.id&&r.reaction===emoji);if(own){setReactions(prev=>({...prev,[id]:(prev[id]||[]).filter(r=>r.id!==own.id)}));const result=await supabase.from('group_chat_reactions').delete().eq('id',own.id);if(result.error){setError(result.error.message);setReactions(prev=>({...prev,[id]:[...(prev[id]||[]),own]}))}}else{const temp={id:`temp-${Date.now()}`,message_id:id,user_id:user.id,reaction:emoji};setReactions(prev=>({...prev,[id]:[...(prev[id]||[]),temp]}));const{data,error:e}=await supabase.from('group_chat_reactions').insert({message_id:id,user_id:user.id,reaction:emoji}).select('id,message_id,user_id,reaction').single();if(e){setReactions(prev=>({...prev,[id]:(prev[id]||[]).filter(r=>r.id!==temp.id)}));setError(e.message)}else setReactions(prev=>({...prev,[id]:(prev[id]||[]).filter(r=>r.id!==temp.id&&r.id!==data.id).concat(data)}))}setAction(null)};
 const releasePointer=e=>{try{if(e?.currentTarget?.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}catch{}};
 const cancel=e=>{clearTimeout(press.current);press.current=null;gesture.current=null;setSwipe(null);releasePointer(e)};
 const start=(e,id,mine)=>{if(e.pointerType==='mouse'&&e.button!==0)return;clearTimeout(press.current);e.currentTarget?.setPointerCapture?.(e.pointerId);const width=feed.current?.clientWidth||window.innerWidth,trigger=Math.max(56,width*SWIPE_TRIGGER_RATIO);gesture.current={id,x:e.clientX,y:e.clientY,moved:false,started:Date.now(),mine,offset:0,trigger};setSwipe({id,offset:0,ready:false});press.current=setTimeout(()=>{if(gesture.current?.id===id&&!gesture.current.moved)setAction(id)},HOLD_MS)};
 const move=e=>{const g=gesture.current;if(!g)return;const dx=e.clientX-g.x,dy=e.clientY-g.y,adx=Math.abs(dx),ady=Math.abs(dy);if(adx<SWIPE_MIN&&ady<SWIPE_MIN)return;if(ady>adx){g.moved=true;clearTimeout(press.current);press.current=null;setSwipe(null);return}const directed=dx*(g.mine?-1:1);if(directed<=0){g.moved=true;clearTimeout(press.current);press.current=null;setSwipe({id:g.id,offset:0,ready:false});return}g.moved=true;clearTimeout(press.current);press.current=null;const trigger=g.trigger||Math.max(56,(feed.current?.clientWidth||window.innerWidth)*SWIPE_TRIGGER_RATIO);const offset=Math.min(trigger,directed);g.offset=offset;g.trigger=trigger;setSwipe({id:g.id,offset,ready:directed>=trigger})};
 const end=e=>{const g=gesture.current;if(!g){releasePointer(e);return}const elapsed=Date.now()-g.started;clearTimeout(press.current);press.current=null;const current=swipe?.id===g.id?swipe:null;const trigger=g.trigger||Math.max(56,(feed.current?.clientWidth||window.innerWidth)*SWIPE_TRIGGER_RATIO);if(g.offset>=trigger){const m=messages.find(x=>x.id===g.id);setSwipe({id:g.id,offset:g.offset,ready:true});requestAnimationFrame(()=>{setReply(m);requestAnimationFrame(()=>setSwipe(null))})}else{setSwipe(current?.offset?{...current,offset:0}:null)}if(!g.moved&&elapsed<450){const now=Date.now();if(lastTap.current.id===g.id&&now-lastTap.current.time<330){lastTap.current={id:null,time:0};like(g.id)}else lastTap.current={id:g.id,time:now}}gesture.current=null;releasePointer(e)};
 const chooseReply=id=>{const m=messages.find(x=>x.id===id);if(m){setReply(m);setAction(null)}};
 const goProfile=id=>{navigateTo('/reader/'+encodeURIComponent(id))};
 const grouped=useMemo(()=>messages.map((m,i)=>({...m,profile:profiles[m.user_id],mine:m.user_id===user?.id,same:i>0&&m.user_id===messages[i-1].user_id&&new Date(m.created_at)-new Date(messages[i-1].created_at)<300000})),[messages,profiles,user]);
 if(route!=='#group-chat')return null;
 return <><style>{css}</style><main className="group-chat-page"><section className="group-chat-shell"><header className="group-chat-header"><button className="group-chat-back" onClick={()=>navigateTo('/profile')} aria-label="Back">‹</button><span className="group-chat-title">💬 Group Chat</span><span className={`group-chat-live ${live?'':'offline'}`}><i/>{live?'LIVE':'RECONNECTING'}</span></header>{error&&<div className="group-error">{error}</div>}<div ref={feed} className="group-chat-feed">{loading?<div className="group-empty"><b>Opening chat…</b></div>:!grouped.length?<div className="group-empty"><b>Say hello.</b><span>Start the conversation.</span></div>:grouped.map(m=>{const p=m.profile,name=nameOf(p,m.user_id,user),target=m.reply_to_message_id?(messages.find(x=>x.id===m.reply_to_message_id)||replyTargets[m.reply_to_message_id]):null,targetName=target?nameOf(profiles[target.user_id],target.user_id,user):'';const rs=reactions[m.id]||[],counts={};rs.forEach(r=>counts[r.reaction]=(counts[r.reaction]||0)+1);const readCount=Math.max(0,(reads[m.id]?.size||0)-(m.mine?1:0));return <article key={m.id} data-message={m.id} className={`group-message ${m.mine?'mine':''} ${m.same?'same':''} ${target&&target.user_id===user?.id?'reply-to-mine':''} ${swipe?.id===m.id?'swiping':''}`} style={swipe?.id===m.id?{transform:`translateX(${(m.mine?-1:1)*swipe.offset}px)`}:{}} onPointerDown={e=>start(e,m.id,m.mine)} onPointerMove={move} onPointerUp={end} onPointerCancel={cancel} draggable="false">{swipe?.id===m.id&&swipe.offset>8&&<span className={`group-swipe-hint ${swipe.ready?'ready':''}`}>↩</span>}<button className="group-avatar" type="button" onClick={()=>goProfile(m.user_id)} onPointerDown={e=>e.stopPropagation()} aria-label={`Open ${name} profile`}>{p?.avatar_url?<img src={p.avatar_url} alt="" draggable="false"/>:<span>{(name||'R').slice(0,1).toUpperCase()}</span>}</button><div className="group-main"><div className="group-meta"><button type="button" onClick={()=>goProfile(m.user_id)} onPointerDown={e=>e.stopPropagation()}>{name}</button><button type="button" className={openTime===m.id?'group-time-open':''} onClick={e=>{e.stopPropagation();setOpenTime(v=>v===m.id?null:m.id)}} onPointerDown={e=>e.stopPropagation()}>{openTime===m.id?exactTime(m.created_at):ago(m.created_at)}</button></div>{target&&<div className="group-reply-preview jumpable" role="button" tabIndex="0" onClick={e=>{e.stopPropagation();scrollToMessage(target.id)}} onPointerDown={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();scrollToMessage(target.id)}}}><strong>{target.user_id===user?.id?'You':targetName}</strong>{target.content}</div>}<div className="group-row"><div className="group-bubble">{m.content}</div><small className="group-read">Read<b>{readCount}</b></small></div>{Object.keys(counts).length>0&&<div className="group-reactions">{Object.entries(counts).map(([emoji,count])=><button key={emoji} type="button" className={`group-reaction ${rs.some(r=>r.user_id===user?.id&&r.reaction===emoji)?'mine':''}`} onPointerDown={e=>e.stopPropagation()} onClick={()=>react(m.id,emoji)}>{emoji}<b>{count}</b></button>)}</div>}</div></article>})}</div>{newCount>0&&!bottom.current&&<button type="button" className="group-new-messages" onClick={()=>scrollBottom()}><b>↓</b>{newCount} new message{newCount===1?'':'s'}</button>}{action&&<><div className="group-action-backdrop" onClick={()=>setAction(null)}/><div className="group-action-sheet" role="dialog" aria-label="Message actions"><div className="group-action-top"><button type="button" onClick={()=>chooseReply(action)}>↩ Reply</button><button type="button" onClick={()=>{like(action);setAction(null)}}>{(likes[action]||[]).includes(user?.id)?'♥ Liked':'♡ Like'}</button><button type="button" onClick={()=>setAction(null)}>×</button></div><div className="group-action-label">Choose a reaction</div><div className="group-emoji-grid">{EMOJIS.map(emoji=><button type="button" key={emoji} onClick={()=>react(action,emoji)}>{emoji}</button>)}</div></div></>}{reply&&<div className="group-replying"><span className="group-replying-mark"/><div className="group-replying-copy"><span className="group-replying-label">Replying to {reply.user_id===user?.id?'yourself':nameOf(profiles[reply.user_id],reply.user_id,user)}</span><span className="group-replying-preview">{reply.content}</span></div><span className="group-replying-send">↵ Send as reply</span><button type="button" onClick={()=>setReply(null)} aria-label="Cancel reply">×</button></div>}<form className="group-composer" onSubmit={e=>{e.preventDefault();send()}}>{!user ? <button type="button" className="group-signin-button" onClick={()=>promptSignIn('chat')}>Sign in to join the conversation</button> : <div className="group-composer-inner"><button className="group-send" type="submit" aria-label="Send" disabled={!user||sending||!text.trim()||cooldown>0}>➤</button><textarea ref={inputRef} onFocus={()=>requestAnimationFrame(()=>feed.current?.scrollTo({top:feed.current.scrollHeight,behavior:'smooth'}))} className="group-input" value={text} onChange={e=>setText(e.target.value.slice(0,MAX_TEXT))} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&window.matchMedia('(min-width:701px)').matches){e.preventDefault();send()}}} placeholder={user?'Message…':'Sign in'} maxLength={MAX_TEXT} rows={1} disabled={!user||sending}/><span className="group-count">{text.length}</span></div>}</form></section></main></>;
}

export function GroupChatLauncher({user}){const[done,setDone]=useState(false);useEffect(()=>{if(!user||done)return;const mount=()=>{const card=document.querySelector('.profile-v2-card'),community=card?.querySelector('.profile-community-card');if(!card||!community)return false;if(card.querySelector('.profile-group-chat-card'))return true;const button=document.createElement('button');button.type='button';button.className='profile-community-card profile-group-chat-card';button.innerHTML='<span class="profile-community-icon group-chat-launch-icon">💬</span><span><strong>Group Chat</strong><small>Talk with the Atma Rekha community</small></span><b>→</b>';button.addEventListener('click',()=>{navigateTo('/community/chat')});community.insertAdjacentElement('afterend',button);return true};if(mount())setDone(true);const observer=new MutationObserver(()=>{if(mount())setDone(true)});observer.observe(document.body,{childList:true,subtree:true});return()=>observer.disconnect()},[user,done]);return null}
