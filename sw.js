/* Poker Table offline worker. Stamped by tools/stamp-offline-cache.cjs; preserve runtime guards. */
'use strict';
const VERSION = 'bankroll-gems-r1-07c5a0837ede';
const EXPECTED_HASHES = Object.freeze({"./anorith-portrait.jpg":"2dee6b5cf1b1add0a00a1e0c7883d2ea45fa8e8a5f26abe054a42d109d24bb3c","./interest-graphs.css":"217eba59aa1ba7db7e0f26e2c92f3dd035c9b633388d0420b72ad3aabe05d87f","./interest-graphs.js":"ce1b84e442ab79f481e946dd86b2074fd727bf05c6cd2648e6e157aff06dd1be","./session-fps.js":"ea3a54b450c24a18db641969204adcc6fe7c12c8ff6b63ebda352d5d1880d82c","./yanma-anorith-native.js":"19ddad4f7d473bb5b3e4c803fc3fcfd676ef775ee0701f2b8abaead594c5a582","./yanma-anorith-ui-r172.js":"956ee386a47a7e79ec43e80596e089ed9aa64342b56853aaee33c10ae697420b","./yanma-anorith.js":"ba4b4a1620629bb448aa849ab97b07dfb83ccfade640753511fd1a5089ae9c15","./yanma-portrait.jpg":"a469b20d5a5bb2066d975172ff238fa2f2dbe7f7148907024b3c4f444038d4e6","DEADLY-ROULETTE-LICENSE.md":"2f9cff5891f86868a39befcf0b085e877671d6142229349c737548e689b532f4","IPAD-SETUP.md":"94db7b84a10dc41082f5296195815419d884af50f88ae712ff60f7f638cc19e7","MACLEOD-PLAYER36-LICENSES.md":"4d7ab539187a2bb61fa667c2505d7bca0c8636b19bb6ed5a3d6fc697047366a5","achievement-xp.js":"2cd63c4f591df479d76e0ee18a8d8ff5369f7739c5f292bf563bddd1cadb117c","achievements-data.js":"9d6aae1ae853f207a18259b6bf7ba1209dff17c71e6bb8ee987949eded1c4294","app.js":"5e11587e6cc9bb96d8a5c98ffdcaab0ac8be9d7af78da66ffe6900c46c24b4b3","arcade-cycle-data.js":"6ea190f3146b1ee789d6f94b86c63a8750a23352777017cb8563e3ffd05a8137","assets/fonts/DEJAVU-COPYRIGHT.txt":"e180b3d65bf650dffffd71dd21b6180767b469a18dd87e1d8552be69bb9ecdf0","assets/fonts/DejaVuSans.ttf":"ae7b7855e115a5966d8b1b3f80f254ccc117ec86f9965e202ee2940453837280","assets/fonts/DejaVuSansMono.ttf":"c805f9436dbc268644c1d9584f01a601a653e028e08fd74b9b949f6cf8304d88","assets/fonts/DejaVuSerif.ttf":"8f2c103bfa3fd5de71f1b92b18f21906b5a26871fb7e19a9a4c9af539c3cc7ab","assets/fonts/LIBERATION-COPYRIGHT.txt":"fe646bf3d73a9066cd92e305cb1d76b9f2b328567bc422708ae5bf0341dbbe0a","assets/fonts/LiberationMono-Regular.ttf":"395fa5ab8d40c8eba390ced528744ea75a7f69aabf3e68b6f925ca0e39a27370","assets/fonts/LiberationSans-Regular.ttf":"4659bc0c58c5028dd488ec928d41d9265db43d9b669fc14ca8b0832daca7b144","assets/fonts/LiberationSerif-Regular.ttf":"705903ae1382f0150f115d6f10a30f5b2f3d6ade649c474afe6366c39174fb65","assets/fonts/manifest.json":"d1221e5772bb220541a1e33340abc3903f8826699ae3dbac6dbdf895a84c9016","audio-additions-r174.js":"1fe7f17560c8abaca3c767ed85aa2317674ff83ae2eafa655cd2db424d79ae58","audio.js":"e61fe09cef7b5a69dfb0cf78b07a749301874c7f49581d527a9b29aceb553b7d","audio/r174/card-draw.mp3":"61901cddb13ed3cb0833593a0e9f15df8f484081c2856542b4f4e69ec3304fe8","audio/r174/chip-bet.mp3":"318a502e57c5daecdcb120efc74310226ebe41c80f2ef5b29271dea45c0dbef8","audio/r174/chip-stack.mp3":"2d4acb8991d76be87dddc46dcba0e9ad549621eacb637afa71d0e664e6d4b524","bankroll-materials-store.js":"7989158bbde8e970f779c592f23bbfffbc8b3562b531151de1648976356afcbc","bankroll-materials.js":"f393c54be0559c7302e5527836ea1e74a3f40009935000b6d619b2d278c51232","bankroll-portrait.jpg":"1af23b4f4fbf77ecd235952756fb7a7082c0514f95032895ecff337f01899e8b","bankroll-pricing.js":"b9f62344398748ad2165e283605bda76f359161b17a288910be01d55f218f040","bankroll-stage2.js":"bd7817cdaa9df82f2ab6abcf1ad67c05a7c2053e67a5c4f4964874addd36900e","bankroll-ui.js":"32bf7cb3262f2d013d55a8cce695b2168b095ff53f82f0afb082b150fa1c85ca","bankroll.css":"e6f50c92e9cbaf03c854e7da01bb2c0358aac5fdc3f4d5e9327db9ef60ea1a04","bankroll.js":"e98105cca9d01228af8af272532220ce16b1f9108de30a247fd639a6681e3c2b","battery-controller.js":"dd37ff6d1e146394f765edbf4cc8b1577994c7414e8954e4f4107fe1e8ccc9d8","battery-display.js":"088a89a8982ade6dd187daa57e39ce79a319c7271037c4c8581bc13c6564b2ab","battery-ui.js":"dd37ff6d1e146394f765edbf4cc8b1577994c7414e8954e4f4107fe1e8ccc9d8","battery.css":"742813a6ded68a216df2ccf0ad4f48c9cc9acab1e31a32602fd7f6be704e300b","battery.js":"5a1d3bc0c5690517ba190a1a41a3f7ab3fd2af3d8334747ea0b0a15cafe390f4","cap-levels.css":"63a995f6e13c8a1c9dc160bc1dfdd94cc36c5f85863aa87730122d36f509d844","cloud-save-r172.js":"c1a0669308ed0ab562594a878c3ccec171e145bd486f84bd50ec1f9eb4c1c0ae","cloud-save.js":"18c45155514b2c41cea782aba3ae2cd4b96a6e0594739cb4c9bede919f36dd23","collection-tracking.js":"8e0ed02004acfbd21395d92172d7a786fec753737ee0a1e337533115af38e21d","combo-lab.css":"de7b584212e4b0f686009ed18440e971910a72cb0d0ed9e725c3ee31366b7d42","combo-lab.html":"cc10b51035a93a1d8385962d85058f2a9bf8955837615e143f8272318d6c2a7c","combo-lab.js":"6022260fa9958ccfa4f1018679809fda493a2a8b0ecbd0db65d6af80554560b6","compound-interest-proof-rci-714f36e0d5f9462fc966ed03f3646874ae8ed04e728e77671b756dc1a5479b3a.js":"714f36e0d5f9462fc966ed03f3646874ae8ed04e728e77671b756dc1a5479b3a","compound-interest-proof.js":"f74b57612185be9e0574a0dc702c4b99a252413e438ac71da5533cfde298b1ff","crit-effects.css":"0df6b7161077543b94f29eb57609a1313112aedc9f12569f66c268fa14b9add8","custom-images.css":"f84b57268bed06be1530d9de2dc61d4cc49f2243616a2c121e478a86ee66865d","custom-images.js":"80b6ff96e6886453f29f3adb0bf32e5046ec40ac1c8a8063a734bc1555b0cfcb","daily-streak-ui-r168.js":"c5728ce9b99223cf420c7ccac5396e779c9fa9a4f47e13c32a004483ff9f9cd6","daily-streak-ui.js":"e5a8ecccdceb40302d40e097025646c5876c3dfb9008c300473a4f77f38a7a61","daily-streak.css":"6f70fe48bf0349c64d4586864b2a4ace24b61b4a57c037059c30f4fb74fd54dc","daily-streak.js":"d53321825c292f12846a72e9a96294d8fd729dffe96d490c738b8f64191e8c4d","daily-tasks-ui-r168.js":"3ddb735fd52a4f3ec571b9b98eaf8b0df167ef1488928d94b7749b8fd4450807","daily-tasks-ui.js":"a041f47059600a13a8de02f2682577a18807e3af15e6b8d0d303f26ef43fdc82","daily-tasks.js":"15594b9bea72731a5b07c63cbb02e76d8dfa144f1088dcf82768544abcc6a275","darts-501.js":"9c1ca83e3939dfe258e8f3ebcb9b7270c17277825b217e7fbc5f93b1d1497894","darts-native.js":"ddc20c014aab0a20789ed5117171c065e8f87869a1b92334e98803cdc4c09cb0","darts-ui.js":"fa20d219f987a234e2f19efe74654b92e32a9a2793531c95a12d9df571324ae0","deadly-roulette.mp3":"ef6aae97cd50a21b36e2a3694619ae2263c5630e40c68d3a43490425ccd2bf11","effect-text.css":"85711d83790f431011d3e634284636d786f4732f13e0caee06e714d39104c457","effect-text.js":"59fb7c8fd10e950b942258b1ae5ffb9e47aec018b16c76071f5b19c99136cfc0","emerald-actions.js":"498c3446b43258061800147e8dcfc681b900186b7eb153a5a3bf4de7d4167ead","emerald-adviser.js":"c8cdbddcc26f17acf3f5907bbde1098b89b14855a6ea9c9e59a9070c737e82bb","emerald-asset.js":"42ac7cfebb197df1caa54fde226a8d1767c7199924e0689672bcd3e2155761e3","emerald-attentive.css":"e6ce67593e78ce429ced7c1e8310737d95322571e98be81aaacf770db1b65bf2","emerald-attentive.js":"91ef011ba54ab4c62b2183fc59c3ba748d57cd14ac461bfef3294ad5484332d7","emerald-blackjack-actions.js":"d5ebbf7bb95db4573ad0a6f1c01be9d2284e71e0783dbfa92c39e6e0bbdfdd95","emerald-blackjack-ui.js":"ae97751ed330c31bf2de9381e7e2085581058c4548ee5cffefdd72133a2becbd","emerald-blackjack.css":"e949819266d7c2dd2cca59fe36e1ca031a734d027a04d661e392ffc192855bab","emerald-blackjack.js":"b29f0900aad6e3600925c78a538271dcf091257f69ae86baa56bf640a5a320de","emerald-card-frames.js":"63abd75ab2b79647bc264d013c50a64b95730b5ef205c34237f26da6b2865095","emerald-cardgame-dialogue.js":"e714ff86cb03e7d6db43a009c8be6b89d114b73640cc04c32770e136a5f777f0","emerald-chat.js":"dcb2d6f6ff3cb409364a699463e87b3919defe4fa6d1dc0878e43e2dea95024c","emerald-chill-actions.js":"b8105cf145b04e73e81fe45b3587d2fd403dde60316da31df850ca63b031bf88","emerald-chill-games.js":"a75ed37c72b38f71a8e84b2af3f6403e5881ab265a396f3db82f17167029165e","emerald-chill-ui.js":"5a2ff8fdfc0217f7db1894f68361c38aa16ead9cd31a0682abeb7a58581a2284","emerald-chill.css":"0408b1fe1a2db6ecce6443cd6247cf82c58029b696474623faab5059ed63447d","emerald-conduct.js":"89c8aceef9fe39fdd6db23cb3c181b23543923372b761fe034571eb928a20fdd","emerald-faceted-gem.svg":"7f27a26ca2f3e22e784e4bc02271a8feed22901a04392554ac826f68030ae2f9","emerald-framed-portrait.png":"92c4afe2443aafa39fadc139ca0b19741ad5bd35a9c93ab32b3a6251bd1cb189","emerald-friendship.js":"aee47d6e74fcf7054d41f5d6a9619123d1fa6f64831196b4711ef64b6cae2cc1","emerald-poker-actions.js":"d92f63a74c8d01101d08c06cceab0123dcf01bd2becb2099339ef3ad986c6447","emerald-poker-events.js":"337b4c373fc2b9c43a2994c98435084632f7bfa391b751b80abacef8844af863","emerald-poker-profile.js":"1da65eed5719a79813bd6a2e24a06ac0bb3bc0ccd09ebf93aaa6b611fefb275a","emerald-poker-ui.js":"5a6618791a8becadea6db1ca8fac2b05394081c6f8f35f53370891fc1f7072c6","emerald-poker.css":"3df4e3bf535e0088cb2d73cff099e6575f7dd132045c95921cebccf48e969ad3","emerald-poker.js":"3a01579e72ddbe2c604ed6231d29f2103750d8c34a108f9e47b825cc3ab0d212","emerald-progress.js":"8f581126a4d0a959d42723f215df60461aaf0cb99a8388c5e8f011ae754e36a5","emerald-roadmap.js":"dc3ea1d89b2345999d26a4e82434896423f6eaf6a62f2dfb0b57d2f8da706639","emerald-runtime.js":"b73b191b2104f7b14c74fea6a6fbf46ac4370f52381cf08ce37160ea46bfc07b","emerald-slots-actions.js":"2c568799940c1b9da668f0beb2cdfd58a22f36e11e9d1c4a3f059eb3a7061727","emerald-slots-lock-audio.js":"e28f4a8f637a7c577aacfd8d65ddc63c9b34de819e1d9a17bcbb216faadf9408","emerald-slots-ui.js":"a249780c8c6a1eee28f473bdd49e02afba21439924acceb05afc757ec47390b3","emerald-slots.css":"299ebe1eb84b9c293e791d33d8361c32b307e4e86b75acb9cdb83b92e24a2178","emerald-slots.js":"e21dc4393c295f58a9de8e8b2e1bcb855cf9277f37bb0e69eb7ac7faa6663fd8","emerald-strict-poker-actions.js":"fb428f06558f1351a39f78772e513d9f1fbafa5ee5df5236b386f8544d32aa55","emerald-strict-poker-ui.js":"08fce488d16346a2a2f46486c9915e7178fc2214a2065549b36a2c2e5edb8cca","emerald-strict-poker.css":"26cca8f8ac4a747d79ac2b3126c27434470a7aebecda7da1e857dfd339d3c42a","emerald-strict-poker.js":"2663a506c5960480e6deaa40e3d673d76a63e1969977d2d374f730bc5a2e0d0c","emerald-survey.css":"9fc5503b54910aef7f4829a92d4b6447b6c96108934f0b9ac5fe6fe4a360b22a","emerald-survey.js":"049f0c334f4027fe289143a042120e25de970c04f772416941c5a854fce40bb3","emerald-text-quirks.js":"95610b5b86b1d15b7c0b61172794714fd9002e6a59bb6dfe594581dc0c8915a9","emerald-typewriter.js":"2e312aeb085746d287522abcc868ea90d27f810a0858ef09c9664a9775a9a525","emerald-ui-r168.js":"16bd651222212c69f98e0ae74d583e76743bd46d3e697685165288aa12ad4a4c","emerald-ui.js":"b8baa42975f06b015267d52207c87d18af2bd77289872920846ecba286f157cc","emerald-workshop.js":"eede94bdda0b387e40ab889700863b05e245ce68b2ad2b36ecd693e44de5e41e","emerald.css":"55f21c2c97e17feaa226ca00cb5de7da3c7d94c2f9680242066717442721f28f","engine.js":"48dce99fc8716aa7ed59f0278c9d8a343c64aedc416653acdab8ef492871a7c0","exp-interest-rci-c03f509fc201e7d0ef9d65eaa94e5c5e3910a69f0108e6c9a5c8d8276ebcf114.js":"c03f509fc201e7d0ef9d65eaa94e5c5e3910a69f0108e6c9a5c8d8276ebcf114","exp-interest.js":"0f35e6353e01c642fa360a5cbffe9a7e848d2a52a0aa60d5ad7c98c2fb44c35d","expansion-host-r168.js":"1e2c65ee0684e9b5c559ee3b840938b11ec600f4c6da4b0dbdd71958a0da8a11","expansion-host.js":"a0a101997af3de4a223348efe39c8db39913f98777609e7e40d8f07c3877c70b","expansion-profile.js":"327a3b0e475a72c8d2fe2f21d04974fbcdacc042658424c99059e761a8091b79","expansion-rewards.js":"24120a878253b912ba65689390f3f6ba6046b705dda64530159b5a029310d179","expansion.css":"4eee2cdc05b08b7368db97a9fc361f2de126041ae7f6663f9da49a6094601596","faucet-activity.css":"cdda4e6bca8c09239e41a42a42de8077711db210d6c793c5482757be5e544d23","faucet-graph.js":"a972ef51011d163f2983aeef005dfcf0621c487a432aca530cf62cf690752fa7","feature-power-r168.js":"30beb81ec62ffdb364d75f847fd8ee4bc7de2a21589a2a2cf1011071e3110ba3","feature-power.js":"6461a938efb7fdaeb4cb61d26251b38a1a432b6d6d08dcc107e050de3914f379","five-jokers.css":"75cbf1d4ca722663eb33427c4b449214536e60b4b990d6def56651514fb47eb6","fonts.css":"9c396cecb6fad3c9c77d829fa4e31282c2cdc4c55180c4799dc83c9aa55707f7","food-bar.js":"316202689f8c185c7670ed35e68080a9fe16d664092d92bf80a9d42410fe903b","food-catalog.js":"a3c730064093a260c5898a3190c78abbf3200e581747b039ffe9d05c3219664c","food-effects.js":"60f6e220a264a63c98c0cbb3202e8217187e2b328cbdc68411ac92916262553f","foods.css":"3c862b8772185cf29144474e40f92b7fc6c1be0a0a8f6d1978fb3aaf57db0955","frenzy.js":"d88a2351f2f21f273c823f8704b7f5290ebe899394dc818e6d7a112aa97781d5","game-audio-data.js":"5cae5792c3c40f93ef4d892022c1ba5f7ee66c97be8ed66445186f90b2e90db7","game-offers-ui-r168.js":"319dd73380a520f3dd9da2f4cf05a469f5a72a28ffb75061809c1e959647d2fe","game-offers-ui.js":"aa44bb8ab18ea698f11d3527984430167635d42c6229e2ce0ad1945b3c164511","game-offers.css":"94701453cbd9de5f6b09796f1f8e99bd54ee42e2248bc5b4597d30c78755506c","game-offers.js":"c84f6d9386b9aa4747d09e5f4644e22e22f25a1fb7ef46d6340c8b1bff6337cd","game-polish.css":"0124a39e7de58f9a936d1429a0a6c32f588aa3653836a162f20371f919b699f0","game-speed-presentation.js":"691fdb0ef58d6cc27ac3aac8d02e0e46b401274b3cb78942900bcae86eb75c5a","game-speed.css":"3f35a053032d7ada12d3912edd2d4200f1c888e2ba8fc98f108d618b137f989d","game-speed.js":"8ea1b7f7523e90f969851636efe56b55fbbb075d9b658ca0464ad405b4ab5350","george-street-shuffle.mp3":"15ee9995e01ffe91678db6ba072ec13cf0bf258f17c01677c5367009932b9c07","i18n-authored.js":"0e98b723ccf3f7254fe2712bd05335ac3a3a21cb8082a31b87d5b9646e434067","i18n-bindings.js":"2abd89791b3704de8c33b1aeeaa20f49bbc011d895d4753182c45d7fba5c43ac","i18n-en-US.js":"0012db20ca5341f0ac3cda01a790a8d3e7c3744f8a15ce4d2315f86f1a8a097f","i18n-es.js":"18ed9e6b2629520ca0348615104583827bbe494ff51d0477d4d2da378cce60fe","i18n-fr.js":"40b41d38e3c963497d7b2f28b717eae910381498d9eb2011d0949f0549fb8064","i18n-r168.js":"2f37fc79492a7356b1a78bcc28061d6a07bbda60854b4be39711f77c5bf7e57e","i18n.js":"8f90192160074f31378a3a060cc42d1d111e2852411e55053f9b7f0ba1f75cec","icon-192.png":"f09f6b6a7f734c9697a26839d01cb8306b463ef945a04edf8360de60bbf7789e","icon-512.png":"6bcc710c835288fe8fddc744a503d7450bf2b571c35624612f1a1175bbb23711","icon-apple-180.png":"6bd472219ed1a48c861b210e2b691d84a06ee01b972d058e45a9124d2b352d59","icon.svg":"747f8f0630a98052f849ea609413065c02dc3f6fcc13cd888a3476351b1d3880","index.html":"7a9a73d8133d1db4cedd6557d71e938e1726dd7b340155a8ee5a80a52712942a","interest-graphs-r168.js":"499abf4ba27b04473ddf71ce6bce99f9d8bf50d2053951a133610918b9e97a9a","interest-legacy.js":"18563f1d3218eec98c39cf987c9169eceed635e8ec67e0e3fb7dee2d2875d38e","interest-settings.js":"cfac84ffbfa26e2df29b975502a3017f508c377aa854c2f435aea137cf293c4e","joker-art.css":"b9f66357fb3dfe99b12ca16064a5e65113b562b9e504aeafb79ec26075f1ae7c","joker-art.js":"a5e10a8d7df7ac10bbbdb489d14546355eed4404cd167dbfa30b2f0695906e85","late-level-costs.js":"6bcdc613dea17f730ddf3d697664c31adfa8fe7e1f5c4261709227c139ce7fd5","late-level-rules-r168.js":"728da24ae584689edb2d762466e385116afe0af2e2fb34cc116f9540edf4e2b1","late-level-rules.js":"eba3519a38547c3468e55c4b72702269170d66d011f636085508a91b58a4db51","late-levels.css":"e6c166e438edd88513aefe5b7fb9b2ee37c2f271888b5cd13967dca10197feab","late-music-data.js":"4b3ee02154dc1fa41793b3a19d607af7c16de55cbc384a5612857935273742dd","level100-choice.js":"148661eac1a997e9943cd06143eea670f049438627b1e5155db322e08b38d6f6","levels-enhancements-r168.js":"bf3bf3824ae6807e4dd291e6fbbf9e168644e6d5504e1af3db383d802d1eb569","levels-enhancements.js":"b2df44ee647f46cd8d88132b8a2130c67c1a1cc8f5abd9f83a832013010c863c","levels-expansion.css":"d55df33a343340906783719a8fc039dea39c594392de339144fcc70d4d6efc8b","levels-ui-r172.js":"5ae2330627eda461fd7898163806f55e2c6b677fdd2984ffc34acf602095a66d","levels-ui.js":"6b77340316d695b282aa0c2e1f0a34ffae83e112a78e9d930a61c204af2ecb73","manifest.webmanifest":"8f7fbb449c2ddf39b40d6649f1bd3195dafe651e95808d49123f7d9c6e4b74a7","manual-recovery-host.js":"6609dd0416cb5237ad1c07fa86a81afac9239d1ee7c42fe51a1e62d8a564fa05","manual-recovery.css":"faa94ac5d46803e5ac16325ff10d53776af5eeb55f3be2b3e052bc7f71f70d10","manual-recovery.html":"1802059f61145e374db27f907a403c1be8e597d016ae6fa3c975ccee3a0ed1df","manual-restoration-model.js":"dd0b96d02d7f12b9867c0ae37b2e59ae998bd59a0ae792188f6a66c90b97a8a5","manual-restoration-storage.js":"e3aaea7daed7500dd6af59ba2236845003b5fee9f900c9471ffda469309ae4ee","manual-restoration-transaction.js":"12c548b9453101a6261d37bee3fe20ec42ae5724680068dfe8f42eac45c7bb03","mining-by-moonlight.mp3":"683e5638ab2b3017a89d9c9a2ab7a3b516956f9dc5651740fed3508eddd35997","motion-r172.js":"62a880907dbd4fae03bce740c31a3c7662808e9e1ee722caed7e66b7d5306aa7","moving-panels-r168.js":"060a694f98dd03f85178be5dc0bc730eade63c4bd214bba0e014ce89e0b6ad1e","moving-panels.css":"107571e69768040680c3a32770471e11f4e8a78331e44c0a0dcc5b8905c08398","moving-panels.js":"6dda66dc4d2ee6aede602696d21f858c93e90aefdcc2a4138f967e9ca31123aa","music-assets.js":"df0e4458f9f75bf6426cfee39b126797d3c9986b2ad59e333abad723ca0c7c9d","music-data.js":"5b8e82045d03315914a75c6fb0bde5fd882180efe23fbdcf97318b4f30e50d1f","native-ending-recovery.js":"8438df44ce6d626ddb8a0eef039d60216b0727e4a27685777a34e32e6849d9d8","native-feature-transaction.js":"e83e88e74f99b4c1bcf8f97c30c2756ba1bedcc6cfe2e26405d9abab5d3c9052","native-observed-work.js":"64b0de129978808b92247129dfe1a560217cf06780246b33a6e163b0da369059","native-player-xp-r168.js":"4ef036c65eaa1d279d75616c31878c6436e4535f27fcbba0c31ad7a4bb0e388e","native-player-xp.js":"6e084df5f7efe049456c47cc26ce8f81c84bb06c736ccc8cf0da8456f8e82fbc","native-profile-host-r172.js":"cf696a2082c4eff74d8f96f4d82a954b1069a5c1b86f873c5cff23b82bdf4172","native-profile-host.js":"027e834980c2e4a5c91b0c1d28d271fa4fb67f7b75894dcddedac11264d5d322","native-quiet-story-ui.js":"69036b585e924cd861f2bc694beb9ac073dbd23f9d9307e9f4f577bce35dcc7f","native-quiet-story.css":"c14319936fb1eff990131cfa3229341ee7b6ef5c651eb4d1994d741673a6d811","native-quiet-story.js":"28a60a893d603b417c92c82ce69c7e6668a9372eb806091314194016b7385858","native-speech.js":"47923d657b1aa91b152f58708cb70bf3fbed1901f4bfb54a6928cc93f47f1769","native-tutorial-ui.js":"845ad823a160cd8d518f1bbf0d3f819cd26c0cee0f38557627d0d7ad1a268f73","native-tutorial.css":"f10b1e832f75248b7951aa9a2d7c7ea6656258b8c77b4596026a3d88b92a1cc9","originalgames/circuit-weaver.html":"6f65dc00dd51385b191a4385a8ce3cf1122912e29de343fda21cf8fe24595a07","originalgames/dodge-slimes.html":"7aacdaf46145cb6bca32b7bb2013d01ce4c519b39e19ecc6a87753060469569a","originalgames/dragon-drill.html":"277bcaa7fc4e425cfbcbf93d7e1fadcd40f5eca355463616d50f02ae925b3bdf","originalgames/emerald-clicker.html":"107c862f93f7c3fd077f1d60e768bd18b118cf125ed35ba6f353fd6846fc1298","originalgames/game-engine.js":"e09885f1d7445780ad82fbaa63b549231e9c3f139b2ab2608df7bc9cba5d90ec","originalgames/game-renderer.js":"c637fdd4730a6fd0d6f01426b84563b30095ea747c8a0845f12f2ea8558b59b8","originalgames/game-runtime.js":"04f0ff7ed5c0f5e95de90d40a9c6c7cc2a0ff2d837c4372b15cbdfa7cc98d902","originalgames/game.css":"b0f37a370fea85551358a34e49455d60fbda51689ee9dbc41c86df05cc62234e","originalgames/idle-dice.html":"7f2919b22c1c7901864b772f5c38b75737951a0d14cf359ba58c2be1251bba1f","originalgames/lantern-guard.html":"6391fc27f979a497ca87c06fa63f6128cc8eb1fdcf8ac64724ad8d73c931f831","originalgames/money-idle-maker.html":"bb6158bcca83c8a007b1c2a27fb158d0eecbdc2a63b44d01bde7398e93c3428d","originalgames/mossbound-critters.html":"51f43614bd7a55bc44ea3a24d4f934e3912243a02372f186b40354c54f66ac6a","originalgames/prism-stack.html":"e7dc565ca960fd34dbf9ab3ca48385f662e22c206a349172e64f2681927465d8","originalgames/profile-xp-host.js":"1074a790f0570c3e0ff06a1e19c25e99525b98fcd13a3f16a20017b78f811382","originalgames/rocket-hit.html":"71a3286d864c4426c6d46fe8512fbff256074194e2d0846d83f25747229f075c","originalgames/snake.html":"a46e942741dc4176fb10afc963ba82e8ca93d86e324866aa0d06dcc0401e904d","originalgames/star-harbor.html":"a877f7367996768adb5f05eb77cd59d67d7e358169fcb6d31f3d769f2d9c5b3e","passive-money-controller-r168.js":"6ba9b7707649f423367c70c90832f7a5fd86dfd12080ce72dd2d7c163a5e5d1b","passive-money-controller.js":"0c71c9c89dacf3cf786d878c984ab533a72cc18871d72a0a14ed9f0bd354ba54","passive-money.js":"0937ccd394de4ba882110c172f2f432063b9f3704c6fcea110265a73d1b75be3","passive-xp.js":"e750e5d70329ec8ee30d0008161cb8c236b98d693ed863812b47e72051537fa2","player-identity.js":"70e684115e4ea56015879374f1644943616c36481bee2e3b7084d777bf8e2df8","poker-commit-audio-r174.js":"a6746076a2e72d7c6c92a9bd25f58fadbe9bbf6fdf2b148a50afc65156a0f2fc","poker-levels.js":"019b6614995601591614a8573cfed01fb6f0be3e04c43289ca442bbae183da21","potions-ui-r168.js":"9998b39ed038cbf7de08ab0eb171b56b33284c3d748cbb7bf5af6e0f242dc1ce","potions-ui.js":"647db43e8fdf2d5cd7e8b934d19420a71740bd0a3772b5c20bf9cc8cfa2f8ed6","potions.css":"5e989e503929329a5dbdc8c5f3e7dc39362414a36578bb945b7fb67b87c9bb4e","potions.js":"95720ad63ccf7ba44543b6e2bac6d0a63ed8463e148eed5c3a2a059b4a466001","power-boundary.js":"20393099d7abefd5dace81185c3d4f796cbe1b7b4b0b5e31de3af8261ffa5200","power-settings-ui-r168.js":"f470bddbf3c52b01eb476793acf66a8ea05616837dd85bcdd811349f9491f320","power-settings-ui-r170.js":"694c8b7998c64f56981f46a91191d593b274f01617af52c74d072a8c7fab8037","power-settings-ui.css":"3dfc1d0c5f06a70a74eec84ef0027f657dcbc7e1bc714129623115c48df2b2f2","power-settings-ui.js":"6b4979f4bc2a3657c382f046c8d6c62053b96444489d88deb8b5d798b4b4af3a","progression.js":"740b356fc744d70fefc5b4095b0bec0b5931511d267ef32f70c9b4d07ebb0b54","pwa.js":"892fe6f5a3a4c1936fe531ef312fc8042417b61b8ebf04e4ae9e7315752a99cd","run-wallet.js":"ca5f164f47978602bd1209e24a1a40e56ff35a1b2ba17757a0004656f211f294","save-slots-r172.js":"16bbe1706c8478013d4f8a7245832d68308333c1c019aa755f6e419e435b88a7","save-slots.js":"4b1dbeb29fafc7f8f92e9d41fac6ea6f528e4ccb0c4dd00dfee2e97e170dda53","session-fps-r168.js":"b3b0f3ecdf1ca6313034b35ded99a790b15bcbc32b1e9553730388a9d9c4fa78","stats.js":"1d7cd98c4bb1775f68b9fbb67f7534cc0de56a17607851ddc6786713ffafd509","stock-market-data.js":"cbf3a0152118cd305b4432a4d41b81d6a1763deb67cc3a906b133a11e3ece542","stock-market-ui.js":"0d7a51556b9092edbac8d9ed8080bcb499ee732612e02a342a1addfb2cf900bf","stock-market.css":"e12ea9ff23cd08fb33310b282ceb3bc804bb1c4f693c6caac11076f0acbb7a04","stock-market.js":"c1b6d6de5b14bb31ef42e32edfa9040c7608340ca6749152de497c20cc2d1aea","style-r168.css":"0abdf943f8f17fcf1d6e5af15f16a8392322612d012018fb484e8c9530a5230e","style.css":"4a28a18bfbdf42b4b1098040b45c3ec9389fc3ca3a55cb622745875f6a3d5440","survey-flower.mp4":"0cd83d944a6ca7822b4a8306cecc60a36e859b041f6702c6a1ad9ead78924451","survey-runner.js":"24de22fcbaf8d4965d49466fcf26c2d11af66174b379c56102de0669fb9961f8","survey-video01.mp4":"98455b50f49009e87e3cb5f517d1d854d78644413ea525fd6282569cb7ba5051","survey-video02.mp4":"b0da286b8b23bf7714b79ac4d4d029367c08e380cb66c233a4555fd334244d6a","survey-video03.mp4":"7a2ae73a7ccf8e8c6e93ce107c9b6d450ebfc61ded19b4255485560ea65cf051","survey-video04.mp4":"2641435c86717904814e519020b2343f8913fba3457345e0f64a7f5ec66a2b71","survey-video05.mp4":"14aca2fcd55cdfeaa61b6249af5d843165520e7c4fceed6fc91bbb6b2498464d","survey-video06.mp4":"66b7d4484313ff1362023f5751cedc65854b9652ffe801a4063f9f24ec5aabfb","survey-video07.mp4":"40d604dd8a9d038525c5ecc821007872d9f035ea9a7b9d2c37243b615a5234ad","survey-video08.mp4":"59b371ff2c5ad4dd9aa21618bd3c26eb53323b838c45a5f4204bcaf70665edd3","survey-video09.mp4":"af803eddc3c3fcb71d1f81082f2fc18294e1211c0057f1704d175f9e85aab9fb","survey-video10.mp4":"49c949924631130c5c5e5494515bd486324c8dfc3ab1c451059b0d72bc6db454","survey-video11.mp4":"a8642751cf9e349481879131bb18b9b968760c532aa4ce2a5522d1b10449d19b","survey-video12.mp4":"002afc6278c970b59dfc40d15df71026e64d3e9837e8d56599fff23bce135d78","survey-videos.js":"7a894aa287a40640056b9e64039a532422a7b3285b2b2f8d69dca0450259a16a","surveys-ui-r172.js":"35ae73e349289506d445c5bd66b2eeb45e1d1b81c8d87ee115c0b77b019522d2","surveys-ui.js":"d66ccda3494b2c6c64b30b64815a73d17a6c47eddc68062ffc3beee42545673b","surveys.css":"662a31d0b10670cfbfbcd1a1b575b80b977e2ac7949c9c778838eb7c03860a1e","surveys.js":"ab0894eec98899efacf6a4041640fab059792c49a5b1c0bfc04b92d7b8ad03b6","table-app-r167.js":"f4f5e89221528464fbdc8d138de8ea63bccfa4b4793a40b9be1b740c7f59db94","table-app-r168.js":"55f2fd1539908e6c49a29a82a202394bca78c1e47e088d178c54547d98fc6761","table-app-r172.js":"dc6b80a6da3b3c19c06462bf27786c7d4f9278c6e02d76638cd1489b6a29ddca","table-audio-r156.js":"d8a14373d0eca2cd0a23bd92537041b0d7df0368c55af2cc0c36d5ec800b0937","text-customization.js":"91164d3c3a1dfc6a6bb06b29a7b41badb92f703aba7433c9a9529c5e8cb25756","tutorial-native-model.js":"de3377b1283cf44182165878a831dde8e393f4c44324735ae2ce5947b6016b05","tutorial-native-policy.js":"fd5a205a9ea7a543a358b6a611927962d2c62db6327e1cc83ee45759f2578733","view-options-r172.js":"3de0feed991050e117bb3014428758a3092b41994bf68a2209b3008342869e4c","xp-cost-policy.js":"a2421a5fb0b379154983c271775d67e98b98108d0c727494d1a6806d92e1919f","yanma-companion.css":"a3835d3be65a5354bb65183c852dfaf47a4490bebd767ccdbdc1a15d9d9d1b03","youtube-music.css":"978f74bf5d110a57460418f9f54fcd9db5a3462be118fe5b3551ddd655cd2b0f","youtube-music.js":"881c25efed14ecc97669c750180e34991ff6128fffd074dc431bfb1bc5fd3cc7","joker-art/ad_watcher.svg":"d2d099f4b852ec5b0a0b00571eea3db8eddd15616219f1f6c8c08577ddd66c1a","joker-art/dialga.svg":"765da44b6c3484723f0dc31d34f84b9fde194cf8f2e67f4010cfab0844c50d72","joker-art/frenzy_joker.svg":"e5a55a0cc69402ecbdf1922f739093107497aed22f2c297e6e2de00394d5bbdd","joker-art/music_joker.svg":"14d070c398883728d6f13e250dd4ae6de0b5ca6eafafc171f22110970d5fdb88","joker-art/para_biddybud.svg":"d444211ec333803f5399055fa8539b59ac76dae68498fe41827a0d75ef0552e7","joker-art/sdrawkcab_rekoj.svg":"76db103fa61e78d6181303373245513bfccef74792103143a4dda27e2a47fd30"});

// Heavy media stays out of install/repair on purpose. The music bundle alone is
// ~30 MB and the songs another ~23 MB; a phone that has to write all of that
// before the release counts as installed will hang the install and then retry
// the whole download on every single load. These are fetched from the network
// and cached best-effort the first time they are actually played.
const DEFERRED = Object.freeze([
  "deadly-roulette.mp3",
  "george-street-shuffle.mp3",
  "mining-by-moonlight.mp3",
  "music-assets.js",
  "survey-flower.mp4",
  "survey-video06.mp4"
]);
const FILES = Object.freeze([
  "compound-interest-proof-rci-714f36e0d5f9462fc966ed03f3646874ae8ed04e728e77671b756dc1a5479b3a.js",
  "exp-interest-rci-c03f509fc201e7d0ef9d65eaa94e5c5e3910a69f0108e6c9a5c8d8276ebcf114.js",
  "table-app-r167.js",
  "DEADLY-ROULETTE-LICENSE.md",
  "IPAD-SETUP.md",
  "MACLEOD-PLAYER36-LICENSES.md",
  "achievement-xp.js",
  "achievements-data.js",
  "app.js",
  "arcade-cycle-data.js",
  "assets/fonts/DEJAVU-COPYRIGHT.txt",
  "assets/fonts/DejaVuSans.ttf",
  "assets/fonts/DejaVuSansMono.ttf",
  "assets/fonts/DejaVuSerif.ttf",
  "assets/fonts/LIBERATION-COPYRIGHT.txt",
  "assets/fonts/LiberationMono-Regular.ttf",
  "assets/fonts/LiberationSans-Regular.ttf",
  "assets/fonts/LiberationSerif-Regular.ttf",
  "assets/fonts/manifest.json",
  "audio.js",
  "table-audio-r156.js",
  "battery-controller.js",
  "battery-display.js",
  "battery-ui.js",
  "battery.css",
  "battery.js",
  "cap-levels.css",
  "cloud-save.js",
  "collection-tracking.js",
  "combo-lab.css",
  "combo-lab.html",
  "combo-lab.js",
  "compound-interest-proof.js",
  "crit-effects.css",
  "custom-images.css",
  "custom-images.js",
  "daily-streak-ui.js",
  "daily-streak.css",
  "daily-streak.js",
  "daily-tasks-ui.js",
  "daily-tasks.js",
  "darts-501.js",
  "darts-native.js",
  "darts-ui.js",
  "deadly-roulette.mp3",
  "effect-text.css",
  "effect-text.js",
  "emerald-actions.js",
  "emerald-adviser.js",
  "emerald-asset.js",
  "emerald-attentive.css",
  "emerald-attentive.js",
  "emerald-blackjack-actions.js",
  "emerald-blackjack-ui.js",
  "emerald-blackjack.css",
  "emerald-blackjack.js",
  "emerald-card-frames.js",
  "emerald-cardgame-dialogue.js",
  "emerald-chat.js",
  "emerald-chill-actions.js",
  "emerald-chill-games.js",
  "emerald-chill-ui.js",
  "emerald-chill.css",
  "emerald-conduct.js",
  "emerald-faceted-gem.svg",
  "emerald-framed-portrait.png",
  "emerald-friendship.js",
  "emerald-poker-actions.js",
  "emerald-poker-events.js",
  "emerald-poker-profile.js",
  "emerald-poker-ui.js",
  "emerald-poker.css",
  "emerald-poker.js",
  "emerald-progress.js",
  "emerald-roadmap.js",
  "emerald-runtime.js",
  "emerald-slots-actions.js",
  "emerald-slots-lock-audio.js",
  "emerald-slots-ui.js",
  "emerald-slots.css",
  "emerald-slots.js",
  "emerald-strict-poker-actions.js",
  "emerald-strict-poker-ui.js",
  "emerald-strict-poker.css",
  "emerald-strict-poker.js",
  "emerald-survey.css",
  "emerald-survey.js",
  "emerald-text-quirks.js",
  "emerald-typewriter.js",
  "emerald-ui.js",
  "emerald-workshop.js",
  "emerald.css",
  "engine.js",
  "exp-interest.js",
  "expansion-host.js",
  "expansion-profile.js",
  "expansion-rewards.js",
  "expansion.css",
  "faucet-activity.css",
  "faucet-graph.js",
  "feature-power.js",
  "five-jokers.css",
  "fonts.css",
  "food-bar.js",
  "food-catalog.js",
  "food-effects.js",
  "foods.css",
  "frenzy.js",
  "game-audio-data.js",
  "game-offers-ui.js",
  "game-offers.css",
  "game-offers.js",
  "game-polish.css",
  "george-street-shuffle.mp3",
  "i18n-authored.js",
  "i18n-bindings.js",
  "i18n-en-US.js",
  "i18n-es.js",
  "i18n-fr.js",
  "i18n.js",
  "icon-192.png",
  "icon-512.png",
  "icon-apple-180.png",
  "icon.svg",
  "index.html",
  "interest-legacy.js",
  "interest-settings.js",
  "joker-art.css",
  "joker-art.js",
  "late-level-costs.js",
  "late-level-rules.js",
  "late-levels.css",
  "late-music-data.js",
  "level100-choice.js",
  "levels-enhancements.js",
  "levels-expansion.css",
  "levels-ui.js",
  "manifest.webmanifest",
  "manual-recovery-host.js",
  "manual-recovery.css",
  "manual-recovery.html",
  "manual-restoration-model.js",
  "manual-restoration-storage.js",
  "manual-restoration-transaction.js",
  "mining-by-moonlight.mp3",
  "motion-r172.js",
  "moving-panels.css",
  "moving-panels.js",
  "music-assets.js",
  "music-data.js",
  "native-ending-recovery.js",
  "native-feature-transaction.js",
  "native-player-xp.js",
  "native-profile-host.js",
  "native-quiet-story-ui.js",
  "native-quiet-story.css",
  "native-quiet-story.js",
  "native-speech.js",
  "native-tutorial-ui.js",
  "native-tutorial.css",
  "originalgames/circuit-weaver.html",
  "originalgames/dodge-slimes.html",
  "originalgames/dragon-drill.html",
  "originalgames/emerald-clicker.html",
  "originalgames/game-engine.js",
  "originalgames/game-renderer.js",
  "originalgames/game-runtime.js",
  "originalgames/game.css",
  "originalgames/idle-dice.html",
  "originalgames/lantern-guard.html",
  "originalgames/money-idle-maker.html",
  "originalgames/mossbound-critters.html",
  "originalgames/prism-stack.html",
  "originalgames/profile-xp-host.js",
  "originalgames/rocket-hit.html",
  "originalgames/snake.html",
  "originalgames/star-harbor.html",
  "passive-money-controller.js",
  "passive-money.js",
  "passive-xp.js",
  "player-identity.js",
  "poker-levels.js",
  "potions-ui.js",
  "potions.css",
  "potions.js",
  "power-boundary.js",
  "power-settings-ui.css",
  "power-settings-ui.js",
  "progression.js",
  "pwa.js",
  "run-wallet.js",
  "save-slots.js",
  "stats.js",
  "stock-market-data.js",
  "stock-market-ui.js",
  "stock-market.css",
  "stock-market.js",
  "style.css",
  "survey-flower.mp4",
  "survey-runner.js",
  "survey-video01.mp4",
  "survey-video02.mp4",
  "survey-video03.mp4",
  "survey-video04.mp4",
  "survey-video05.mp4",
  "survey-video06.mp4",
  "survey-video07.mp4",
  "survey-video08.mp4",
  "survey-video09.mp4",
  "survey-video10.mp4",
  "survey-video11.mp4",
  "survey-video12.mp4",
  "survey-videos.js",
  "surveys-ui.js",
  "surveys.css",
  "surveys.js",
  "text-customization.js",
  "tutorial-native-model.js",
  "tutorial-native-policy.js",
  "xp-cost-policy.js",
  "game-speed-presentation.js",
  "game-speed.css",
  "game-speed.js",
  "native-observed-work.js",
  "./yanma-anorith.js",
  "./yanma-anorith-native.js",
  "./yanma-anorith-ui-r172.js",
  "./yanma-portrait.jpg",
  "./anorith-portrait.jpg",
  "youtube-music.js",
  "youtube-music.css",
  "yanma-companion.css",
  "./interest-graphs.css",
  "./interest-graphs.js",
  "./session-fps.js",
  "cloud-save-r172.js",
  "daily-streak-ui-r168.js",
  "daily-tasks-ui-r168.js",
  "emerald-ui-r168.js",
  "expansion-host-r168.js",
  "feature-power-r168.js",
  "game-offers-ui-r168.js",
  "i18n-r168.js",
  "interest-graphs-r168.js",
  "late-level-rules-r168.js",
  "levels-enhancements-r168.js",
  "levels-ui-r172.js",
  "moving-panels-r168.js",
  "native-player-xp-r168.js",
  "native-profile-host-r172.js",
  "passive-money-controller-r168.js",
  "potions-ui-r168.js",
  "power-settings-ui-r168.js",
  "save-slots-r172.js",
  "session-fps-r168.js",
  "style-r168.css",
  "surveys-ui-r172.js",
  "table-app-r168.js",
  "view-options-r172.js",
  "table-app-r172.js",
  "power-settings-ui-r170.js",
  "audio-additions-r174.js",
  "poker-commit-audio-r174.js",
  "audio/r174/card-draw.mp3",
  "audio/r174/chip-bet.mp3",
  "audio/r174/chip-stack.mp3",
  "bankroll-portrait.jpg",
  "bankroll-pricing.js",
  "bankroll-ui.js",
  "bankroll-materials-store.js",
  "bankroll-materials.js",
  "bankroll-stage2.js",
  "bankroll.css",
  "bankroll.js"
]);
const BASE = new URL('./', self.registration.scope);
const DEFERRED_URLS = new Set(DEFERRED.map(name => new URL(name, BASE).href));
const PREFIX = 'poker-table-pwa-v1|' + encodeURIComponent(BASE.pathname) + '|';
const CACHE = PREFIX + VERSION;
const URLS = new Map(FILES.map(name => [new URL(name, BASE).href, name]));
const QUERY_URLS = new Map([["achievements-data.js?mr=manual-recovery-55-v1","achievements-data.js"],["arcade-cycle-data.js?mr=manual-recovery-55-v1","arcade-cycle-data.js"],["bankroll-pricing.js?mr=manual-recovery-55-v1&br=b9f62344398748ad","bankroll-pricing.js"],["bankroll-pricing.js?three=b9f62344398748ad","bankroll-pricing.js"],["bankroll.js?mr=manual-recovery-55-v1&br=e98105cca9d01228","bankroll.js"],["bankroll.js?three=e98105cca9d01228","bankroll.js"],["battery-display.js?mr=manual-recovery-55-v1","battery-display.js"],["battery.js?mr=manual-recovery-55-v1&three=5a1d3bc0c5690517","battery.js"],["collection-tracking.js?mr=manual-recovery-55-v1","collection-tracking.js"],["combo-lab.css?three=de7b584212e4b0f6","combo-lab.css"],["combo-lab.js?three=767ab71c4bb8b280","combo-lab.js"],["compound-interest-proof.js?compound=f74b57612185be9e","compound-interest-proof.js"],["custom-images.js?mr=manual-recovery-55-v1","custom-images.js"],["daily-streak.js?mr=manual-recovery-55-v1","daily-streak.js"],["daily-tasks.js?mr=manual-recovery-55-v1&three=15594b9bea72731a","daily-tasks.js"],["darts-501.js?mr=manual-recovery-55-v1","darts-501.js"],["darts-native.js?mr=manual-recovery-55-v1","darts-native.js"],["emerald-adviser.js?r32=c8cdbddcc26f","emerald-adviser.js"],["emerald-asset.js?r45=42ac7cfebb19","emerald-asset.js"],["emerald-blackjack-ui.js?r45=ae97751ed330","emerald-blackjack-ui.js"],["emerald-blackjack.js?mr=manual-recovery-55-v1","emerald-blackjack.js"],["emerald-chat.js?r32=dcb2d6f6ff3c","emerald-chat.js"],["emerald-chill-games.js?mr=manual-recovery-55-v1&three=a75ed37c72b38f71","emerald-chill-games.js"],["emerald-chill-ui.js?r45=5a2ff8fdfc02","emerald-chill-ui.js"],["emerald-friendship.js?mr=manual-recovery-55-v1","emerald-friendship.js"],["emerald-poker-events.js?mr=manual-recovery-55-v1&three=337b4c373fc2b9c4","emerald-poker-events.js"],["emerald-poker-profile.js?mr=manual-recovery-55-v1","emerald-poker-profile.js"],["emerald-poker-ui.js?r32=5a6618791a8b","emerald-poker-ui.js"],["emerald-poker.js?mr=manual-recovery-55-v1","emerald-poker.js"],["emerald-progress.js?r32=8f581126a4d0","emerald-progress.js"],["emerald-progress.js?r45=8f581126a4d0","emerald-progress.js"],["emerald-roadmap.js?r32=dc3ea1d89b23","emerald-roadmap.js"],["emerald-roadmap.js?r45=dc3ea1d89b23","emerald-roadmap.js"],["emerald-runtime.js?r32=130ef85d8633","emerald-runtime.js"],["emerald-slots-actions.js?r32=2c568799940c","emerald-slots-actions.js"],["emerald-slots-ui.js?r32=a249780c8c6a","emerald-slots-ui.js"],["emerald-slots.js?mr=manual-recovery-55-v1","emerald-slots.js"],["emerald-strict-poker.js?mr=manual-recovery-55-v1","emerald-strict-poker.js"],["emerald-text-quirks.js?r34=95610b5b86b1","emerald-text-quirks.js"],["emerald-typewriter.js?r38=2e312aeb0857","emerald-typewriter.js"],["emerald-workshop.js?mr=manual-recovery-55-v1&three=5046f08004991aec","emerald-workshop.js"],["emerald.css?r45q11=55f21c2c97e1","emerald.css"],["engine.js?ja=a3647eeadbbb5f23","engine.js"],["engine.js?ja=b6abd471d50f8f6c","engine.js"],["engine.js?ja=c61fa63852d99d6d","engine.js"],["engine.js?r32=dcf92fe66114","engine.js"],["engine.js?three=dcf92fe66114ad08","engine.js"],["exp-interest.js?mr=manual-recovery-55-v1","exp-interest.js"],["expansion-profile.js?mr=manual-recovery-55-v1","expansion-profile.js"],["expansion-rewards.js?mr=manual-recovery-55-v1","expansion-rewards.js"],["food-catalog.js?mr=manual-recovery-55-v1","food-catalog.js"],["food-catalog.js?three=a3c730064093a260","food-catalog.js"],["food-effects.js?ja=60f6e220a264a63c","food-effects.js"],["food-effects.js?mr=manual-recovery-55-v1","food-effects.js"],["food-effects.js?three=b47889be002de47a","food-effects.js"],["frenzy.js?mr=manual-recovery-55-v1","frenzy.js"],["frenzy.js?three=bd443b50dd4b4977","frenzy.js"],["game-offers.js?mr=manual-recovery-55-v1","game-offers.js"],["game-speed-presentation.js?gs50=47477681c6d8","game-speed-presentation.js"],["game-speed.css?gs50=3f35a053032d","game-speed.css"],["game-speed.js?gs50=8ea1b7f7523e","game-speed.js"],["i18n-authored.js?i18nc=0e98b723ccf3f725","i18n-authored.js"],["i18n-bindings.js?perf=2abd89791b3704de","i18n-bindings.js"],["i18n-en-US.js?r32=0012db20ca53","i18n-en-US.js"],["i18n-es.js?r32=18ed9e6b2629","i18n-es.js"],["i18n-fr.js?r32=40b41d38e3c9","i18n-fr.js"],["interest-graphs.css?r32=217eba59aa1b","interest-graphs.css"],["interest-legacy.js?compound=18563f1d3218eec9","interest-legacy.js"],["interest-settings.js?mr=manual-recovery-55-v1","interest-settings.js"],["joker-art.js?ja=17053c8b5d270117","joker-art.js"],["late-level-costs.js?mr=manual-recovery-55-v1","late-level-costs.js"],["levels-ui-r172.js?ja=5ae2330627eda461","levels-ui-r172.js"],["manual-recovery-host.js?mr=manual-recovery-55-v1&cap=empty-cap-ledger-r1","manual-recovery-host.js"],["manual-restoration-model.js?mr=manual-recovery-55-v1","manual-restoration-model.js"],["manual-restoration-storage.js?mr=manual-recovery-55-v1","manual-restoration-storage.js"],["manual-restoration-transaction.js?r32=12c548b94531","manual-restoration-transaction.js"],["motion-r172.js?ja=62a880907dbd4fae","motion-r172.js"],["motion-r172.js?r172=2df39ca90251","motion-r172.js"],["native-ending-recovery.js?mr=manual-recovery-55-v1","native-ending-recovery.js"],["native-feature-transaction.js?mr=manual-recovery-55-v1","native-feature-transaction.js"],["native-observed-work.js?r139=dfc3a5be0634","native-observed-work.js"],["native-profile-host-r172.js?ja=3d01182950a116ea","native-profile-host-r172.js"],["native-quiet-story.js?mr=manual-recovery-55-v1","native-quiet-story.js"],["native-speech.js?three=47923d657b1aa91b","native-speech.js"],["originalgames/game-engine.js?mr=manual-recovery-55-v1","originalgames/game-engine.js"],["passive-money.js?gs50=0937ccd394de","passive-money.js"],["passive-money.js?mr=manual-recovery-55-v1&three=0937ccd394de4ba8","passive-money.js"],["passive-money.js?three=0937ccd394de4ba8","passive-money.js"],["passive-xp.js?gs50=e750e5d70329","passive-xp.js"],["passive-xp.js?mr=manual-recovery-55-v1&three=e750e5d70329ec8e","passive-xp.js"],["player-identity.js?mr=manual-recovery-55-v1","player-identity.js"],["poker-levels.js?mr=manual-recovery-55-v1","poker-levels.js"],["potions-ui-r168.js?ja=9998b39ed038cbf7","potions-ui-r168.js"],["potions.js?ja=95720ad63ccf7ba4","potions.js"],["potions.js?mr=manual-recovery-55-v1","potions.js"],["potions.js?three=b5cba063beef71fd","potions.js"],["power-boundary.js?mr=manual-recovery-55-v1","power-boundary.js"],["progression.js?mr=manual-recovery-55-v1&three=740b356fc744d70f","progression.js"],["progression.js?ya=740b356fc744","progression.js"],["run-wallet.js?mr=manual-recovery-55-v1&three=ca5f164f47978602","run-wallet.js"],["run-wallet.js?three=ca5f164f47978602","run-wallet.js"],["stats.js?mr=manual-recovery-55-v1","stats.js"],["stock-market-data.js?mr=manual-recovery-55-v1","stock-market-data.js"],["stock-market.js?mr=manual-recovery-55-v1","stock-market.js"],["survey-runner.js?mr=manual-recovery-55-v1","survey-runner.js"],["survey-videos.js?mr=manual-recovery-55-v1","survey-videos.js"],["surveys.js?mr=manual-recovery-55-v1","surveys.js"],["table-app-r172.js?ja=e4bb61c03a5869ca","table-app-r172.js"],["table-app-r172.js?ja=e7d82112c1090666","table-app-r172.js"],["table-app-r172.js?ja=ec1219d502dddd10","table-app-r172.js"],["table-app-r172.js?perf=11d6ad8a5e6392a0","table-app-r172.js"],["text-customization.js?mr=manual-recovery-55-v1","text-customization.js"],["tutorial-native-model.js?mr=manual-recovery-55-v1","tutorial-native-model.js"],["tutorial-native-policy.js?mr=manual-recovery-55-v1","tutorial-native-policy.js"],["tutorial-native-policy.js?three=fd5a205a9ea7a543","tutorial-native-policy.js"],["xp-cost-policy.js?all3=a2421a5fb0b37915","xp-cost-policy.js"],["yanma-anorith-native.js?r32=19ddad4f7d47","yanma-anorith-native.js"],["yanma-anorith-ui-r172.js?r172=956ee386a47a","yanma-anorith-ui-r172.js"],["yanma-anorith.js?ya=ba4b4a162062","yanma-anorith.js"],["yanma-companion.css?r45q11=a3835d3be65a","yanma-companion.css"],["native-profile-host-r172.js?host=79e8c0a3f3e4ba36","native-profile-host-r172.js"],["table-app-r172.js?host=f92a0cde6ab0fdb8","table-app-r172.js"],["save-slots-r172.js?host=4ef55923b2cc9a14","save-slots-r172.js"],["cloud-save-r172.js?act=a8053be6b1cac34e","cloud-save-r172.js"],["moving-panels-r168.js?act=060a694f98dd03f8","moving-panels-r168.js"],["native-profile-host-r172.js?act=e5d7a868713ce579","native-profile-host-r172.js"],["table-app-r172.js?act=0ded973964f3b8d5","table-app-r172.js"],["bankroll-stage2.js?gems=b5c5ac66495884ed","bankroll-stage2.js"],["cloud-save-r172.js?save=cabbc6e88d618e44","cloud-save-r172.js"],["native-observed-work.js?save=64b0de129978808b","native-observed-work.js"],["save-slots-r172.js?save=7874fbf5dab4583b","save-slots-r172.js"],["table-app-r172.js?save=42de22551359d976","table-app-r172.js"],["bankroll-materials-store.js?ciw=7989158bbde8e970","bankroll-materials-store.js"],["bankroll-stage2.js?ciw=bd7817cdaa9df82f","bankroll-stage2.js"],["bankroll-ui.js?ciw=32bf7cb3262f2d01","bankroll-ui.js"],["cloud-save-r172.js?ciw=70a0e06e80246af7","cloud-save-r172.js"],["native-feature-transaction.js?ciw=e83e88e74f99b4c1","native-feature-transaction.js"],["native-profile-host-r172.js?ciw=a7f2eb510a8d8edd","native-profile-host-r172.js"],["table-app-r172.js?ciw=b4aa47c2064034d1","table-app-r172.js"],["cloud-save-r172.js?jb=c1a0669308ed0ab5","cloud-save-r172.js"],["combo-lab.js?jb=6022260fa9958ccf","combo-lab.js"],["emerald-runtime.js?jb=b73b191b2104f7b1","emerald-runtime.js"],["emerald-ui-r168.js?jb=db6f193ac3c51e7a","emerald-ui-r168.js"],["engine.js?jb=a5d12ce1acbbd15c","engine.js"],["frenzy.js?jb=91796dbb210b76fb","frenzy.js"],["joker-art.js?jb=7c026aa129b56e0d","joker-art.js"],["native-profile-host-r172.js?jb=cf696a2082c4eff7","native-profile-host-r172.js"],["style-r168.css?jb=2401bb919e740fbc","style-r168.css"],["table-app-r172.js?jb=6c1c35204154b211","table-app-r172.js"],["emerald-actions.js?jc=498c3446b4325806","emerald-actions.js"],["emerald-workshop.js?jc=eede94bdda0b387e","emerald-workshop.js"],["engine.js?jc=6926da41f7726980","engine.js"],["joker-art.js?jc=af1b25e84b9607bb","joker-art.js"],["save-slots-r172.js?jc=117b400ee4c08d20","save-slots-r172.js"],["style-r168.css?jc=79fb96318d246ca9","style-r168.css"],["table-app-r172.js?jc=819fcc0beb7ecbce","table-app-r172.js"],["emerald-ui-r168.js?jd=16bd651222212c69","emerald-ui-r168.js"],["engine.js?jd=48dce99fc8716aa7","engine.js"],["frenzy.js?jd=d88a2351f2f21f27","frenzy.js"],["game-speed-presentation.js?jd=691fdb0ef58d6cc2","game-speed-presentation.js"],["joker-art.js?jd=a5e10a8d7df7ac10","joker-art.js"],["save-slots-r172.js?jd=16bbe1706c847801","save-slots-r172.js"],["style-r168.css?jd=0abdf943f8f17fcf","style-r168.css"],["table-app-r172.js?jd=dc6b80a6da3b3c19","table-app-r172.js"],["table-audio-r156.js?jd=d8a14373d0eca2cd","table-audio-r156.js"]].map(([u, name]) => [new URL(u, BASE).href, new URL(name, BASE).href]));
const INDEX = new URL('index.html', BASE).href;
// An optional audio-only asset, deliberately absent from install/repair FILES.
const RECORDING_URL = new URL('your-recording-r156.m4a', BASE).href;
const RECORDING_BYTES = 2124151;
const RECORDING_SHA256 = '539b7a1058fba4e614e247471f0e8948ae722fa896d0ca823b9eb762dd4f883c';

const ADDED_EFFECTS = new Map([["audio/r174/card-draw.mp3",{"bytes":12288,"sha256":"61901cddb13ed3cb0833593a0e9f15df8f484081c2856542b4f4e69ec3304fe8"}],["audio/r174/chip-bet.mp3",{"bytes":38400,"sha256":"318a502e57c5daecdcb120efc74310226ebe41c80f2ef5b29271dea45c0dbef8"}],["audio/r174/chip-stack.mp3",{"bytes":51456,"sha256":"2d4acb8991d76be87dddc46dcba0e9ad549621eacb637afa71d0e664e6d4b524"}]].map(([name,row])=>[new URL(name, BASE).href,Object.freeze(row)]));
const OPTIONAL_SONGS = new Map([["audio/r174/casino-lottery.mp3",{"bytes":1331618,"sha256":"9066255ab852cf2d26de0ebde73d6d2ca934c93eab4bf9ac838448061d0dfcd9"}],["audio/r174/las-vegas.mp3",{"bytes":2341407,"sha256":"501add697ec090a62c173e5cde12611d7fd96ad9e74db9f57d5255935855cbe0"}],["audio/r174/rpg-battle.mp3",{"bytes":3732480,"sha256":"1ce70389d74b91a1bc62f0709e649ca07cd7d39a61b42c0af0546afe4f9e0b86"}],["audio/r174/epic-game.mp3",{"bytes":4235598,"sha256":"4a12a462b57e43ac0e7f38cab8c71ede193b3fa9ef67df59f0b44ae672a43a29"}],["audio/r174/lucky-streak.mp3",{"bytes":3204075,"sha256":"1767ddede23a3122e92f20e9cec21e9de9c27e53d4d8a659f2fa2381d253e49e"}],["audio/r174/upbeat-game-loop.mp3",{"bytes":1229635,"sha256":"e4ddf33adbc06904080b9cb21be8862f503393ced7a2a13bd707f88f079546cd"}],["audio/r174/puzzle-game-loop.mp3",{"bytes":2363977,"sha256":"c2dab2c408de2b6ad2f6cb4df17ad3174c29c824221409f1b1d6ee871061bf57"}],["audio/r174/gameboy.mp3",{"bytes":3963423,"sha256":"ba80a9a3bc1b7399c9520c3753785b6b9dfe602ef02b85491a159dbec40f5d95"}],["audio/r174/breath.mp3",{"bytes":6725100,"sha256":"95828425b68876a2988b9a868eb8c8bf8a66fe7c633a803510bb08b010384c8e"}],["audio/r174/poker-game-night.mp3",{"bytes":4392960,"sha256":"02435a6f057c0468b365ffac87daf972314901674702fb73b464f5698d0d89b4"}],["audio/r174/casino-jazz-intro.mp3",{"bytes":2858840,"sha256":"856579d5105ed308389dcfe8bee2c5c735a419a75fce5747c31de23fb3bb0b09"}],["audio/r174/casino.mp3",{"bytes":2089795,"sha256":"999c9c06c586f5d18a81f72b44c26a7a8466e9259d3a7247abe4b30114ee3af1"}],["audio/r174/vip-casino-7.mp3",{"bytes":3561984,"sha256":"b0bf0dcce78b58fce9bbc26c68d96e1b21325bb486c7f4546dc6b9aba96e8ddd"}]].map(([name,row])=>[new URL(name, BASE).href,Object.freeze(row)]));

// R174 only. Streaming is required: arrayBuffer() on an untrusted length would be unbounded.
async function readVerifiedMP3(response, url, metadata, signal) {
  const size = metadata.bytes, declared = response.headers.get('content-length');
  const encoding = response.headers.get('content-encoding');
  if (signal.aborted) throw new Error('asset_cancelled');
  if (response.status !== 200 || response.redirected || /^(?:opaque|opaqueredirect|error)$/.test(response.type) ||
      (response.url && response.url !== url) || response.headers.has('content-range') ||
      (encoding && encoding.toLowerCase() !== 'identity') || !response.body?.getReader) {
    void response.body?.cancel().catch(() => {});
    throw new Error('asset_read_failed');
  }
  if (!Number.isSafeInteger(size) || size < 1 || size > 12*1024*1024 ||
      (declared !== null && (!/^\d+$/.test(declared) || Number(declared) !== size))) {
    void response.body.cancel().catch(() => {});
    throw new Error('asset_size_limit');
  }
  const bytes = new Uint8Array(size), reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', cancel, {once:true});
  let offset = 0, complete = false;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (signal.aborted) throw new Error('asset_cancelled');
      if (done) break;
      if (!value?.byteLength || value.byteLength > size-offset) throw new Error('asset_size_limit');
      bytes.set(value,offset); offset += value.byteLength;
    }
    complete = true;
    if (offset !== size) throw new Error('asset_read_failed');
    const hash = await globalThis.crypto.subtle.digest('SHA-256',bytes);
    if (signal.aborted) throw new Error('asset_cancelled');
    if (Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('') !== metadata.sha256) {
      throw new Error('asset_integrity_mismatch');
    }
    return bytes.buffer;
  } finally {
    signal.removeEventListener('abort',cancel);
    if (!complete) cancel();
    reader.releaseLock();
  }
}

// The new background allowlist is deliberately not part of install/repair FILES.
async function addedMP3Response(response, url, metadata, signal) {
  const bytes = await readVerifiedMP3(response,url,metadata,signal);
  return new Response(bytes,{status:200,headers:{'Content-Type':'audio/mpeg','Content-Length':String(metadata.bytes)}});
}
const songUnavailable = () => new Response('Local soundtrack unavailable.',{status:503});
let songReads = 0, songCacheWrite = null;
function serveOptionalSong(event, url, metadata) {
  // Bound simultaneous verified reads across tabs; no queue of full song bodies.
  if (songReads>=2) { event.respondWith(Promise.resolve(songUnavailable())); return; }
  songReads++;
  const request = event.request, controller = new AbortController(), signal = controller.signal;
  let cancelled, write = null;
  const stopped = new Promise(resolve=>{cancelled=resolve;});
  const abort = () => { controller.abort(); cancelled(songUnavailable()); };
  const timer = setTimeout(abort,20000);
  request.signal.addEventListener('abort',abort,{once:true});
  if (request.signal.aborted) abort();
  const work = (async () => {
    if (signal.aborted) return songUnavailable();
    const cache = await caches.open(CACHE).catch(()=>null);
    if (signal.aborted) return songUnavailable();
    const saved = await cache?.match(url).catch(()=>null);
    if (saved) {
      try { return await addedMP3Response(saved,url,metadata,signal); }
      catch (_) { /* Corruption or eviction: only the exact candidate can replace it. */ }
    }
    if (signal.aborted) return songUnavailable();
    const response = await fetch(new Request(url,{cache:'no-store',credentials:'omit',redirect:'error',signal}));
    const verified = await addedMP3Response(response,url,metadata,signal);
    if (cache && !songCacheWrite && !signal.aborted) {
      // Cache one verified body in the background; quota or a slow store never gates playback.
      const copy=verified.clone();
      songCacheWrite = write = Promise.resolve().then(()=>cache.put(url,copy)).catch(()=>{}).finally(()=>{songCacheWrite=null;});
    }
    return verified;
  })().catch(songUnavailable).finally(()=>{
    songReads--; clearTimeout(timer);
    request.signal.removeEventListener('abort',abort);
  });
  event.respondWith(Promise.race([work,stopped]));
  event.waitUntil(work.then(()=>write));
}

async function digest(response, size) {
  const data = await response.clone().arrayBuffer();
  if (size !== undefined && data.byteLength !== size) return '';
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

async function prepareCache() {
  // Fetch and verify the whole release before writing. Mixed/partial deployments cannot install.
  const responses = await Promise.all(FILES.filter(name => !DEFERRED.includes(name)).map(async name => {
    const url = new URL(name, BASE).href;
    const clip = ADDED_EFFECTS.get(url);
    if (clip) {
      const controller = new AbortController();
      const timeout = setTimeout(()=>controller.abort(),8000);
      try {
        const response = await fetch(new Request(url,{cache:'reload',credentials:'omit',redirect:'error',signal:controller.signal}));
        return [url,await addedMP3Response(response,url,clip,controller.signal)];
      } finally { clearTimeout(timeout); }
    }
    const response = await fetch(new Request(url, {
      cache: 'reload', credentials: 'same-origin', redirect: 'error'
    }));
    if (response.status !== 200 || response.type === 'opaque' ||
        (response.url && response.url !== url)) throw new Error('Incomplete local release: ' + name);
    if (EXPECTED_HASHES && await digest(response) !== EXPECTED_HASHES[name]) {
      throw new Error('Release integrity mismatch: ' + name);
    }
    return [url, response];
  }));
  const cache = await caches.open(CACHE);
  await Promise.all(responses.map(([url, response]) => cache.put(url, response)));
}
let repair = null;

self.addEventListener('install', event => {
  event.waitUntil(prepareCache());
  // Deliberately no skipWaiting: an update must not replace a live hand's worker.
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim(); // First install can enable offline use without a reload.
  })());
});

// Positive release handshake: old workers intentionally cannot authorize recovery.
self.addEventListener('message', event => {
  const data = event.data, port = event.ports && event.ports[0];
  if (data?.type !== 'BO_MANUAL_RELEASE_QUERY' || !port || typeof data.nonce !== 'string' || data.nonce.length > 100) return;
  port.postMessage({type:'BO_MANUAL_RELEASE',nonce:data.nonce,release:'manual-recovery-55-v1',version:VERSION,modelSha256:EXPECTED_HASHES['manual-restoration-model.js'],hostSha256:EXPECTED_HASHES['manual-recovery-host.js']});
});

async function recordingResponse(request) {
  // Cache Storage is optional for ordinary online playback. Only the exact,
  // complete and independently verified asset may enter this release's cache.
  const cache = await caches.open(CACHE).catch(() => null);
  const saved = await cache?.match(RECORDING_URL).catch(() => null);
  if (saved) return saved;
  try {
    const response = await fetch(new Request(RECORDING_URL, {
      cache: 'no-store', credentials: 'omit', redirect: 'error', signal: request.signal
    }));
    if (response.status !== 200 || response.type === 'opaque' || response.headers.has('content-range') ||
        (response.url && response.url !== RECORDING_URL) ||
        await digest(response, RECORDING_BYTES) !== RECORDING_SHA256) throw new Error('Recording integrity mismatch');
    await cache?.put(RECORDING_URL, response.clone()).catch(() => {});
    return response;
  } catch (_) {
    return new Response('Local recording unavailable.', {status:503});
  }
}

async function deferredResponse(request, key) {
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = cache ? await cache.match(key).catch(() => null) : null;
  if (hit) return hit;
  const response = await fetch(request);
  if (response && response.status === 200 && response.type === 'basic') {
    cache?.put(key, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== BASE.origin || url.username || url.password) return;
  const aliased = url.search && !request.headers.has('range') && (request.destination === 'script' || request.destination === 'style') ? QUERY_URLS.get(url.href) : null;
  if (url.search && !aliased) return;
  if (url.href === RECORDING_URL) {
    // The native decoder requests one full GET; allow unrelated clients' ranges through.
    if (!request.headers.has('range')) event.respondWith(recordingResponse(request));
    return;
  }
  const song = OPTIONAL_SONGS.get(url.href);
  if (song) {
    if (!request.headers.has('range')) serveOptionalSong(event,url.href,song);
    return;
  }
  if (ADDED_EFFECTS.has(url.href) && request.headers.has('range')) return;
  // Only the literal root URL aliases index.html. Unknown paths, saves, and requests are untouched.
  const key = aliased || (url.href === BASE.href ? INDEX : url.href);
  if (DEFERRED_URLS.has(key)) {
    // Ranges and offline copies are the browser's business for these; never let a
    // missing media file trigger a release repair.
    if (request.headers.has('range')) return;
    event.respondWith(deferredResponse(request, key));
    return;
  }
  if (!URLS.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let response = await cache.match(key);
    if (!response && EXPECTED_HASHES) {
      // Storage may be evicted independently of the worker. Repair only a complete,
      // byte-identical release; never fetch one newer module into an older bundle.
      try {
        if (!repair) repair = prepareCache().finally(() => { repair = null; });
        await repair;
        response = await (await caches.open(CACHE)).match(key);
      } catch (_) { /* Offline or a different server release: preserve version isolation. */ }
    }
    // Safari/other media players may require byte ranges even for cached MP4.
    // Slice only the reviewed local video, never external requests or save data.
    if (response && /^survey-(?:flower|video(?:0[1-9]|1[0-2]))\.mp4$/.test(URLS.get(key) || '') && request.headers.get('range')) {
      const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range'));
      const bytes = await response.arrayBuffer(), size = bytes.byteLength;
      let start = range && range[1] ? Number(range[1]) : 0;
      let end = range && range[2] ? Number(range[2]) : size - 1;
      if (range && !range[1] && range[2]) { start = Math.max(0, size - Number(range[2])); end = size - 1; }
      if (!range || !range[1] && !range[2] || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) {
        return new Response(null, {status:416, headers:{'Content-Range':'bytes */' + size}});
      }
      end = Math.min(end, size - 1);
      return new Response(bytes.slice(start,end + 1), {status:206, headers:{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Range':'bytes ' + start + '-' + end + '/' + size,'Content-Length':String(end - start + 1)}});
    }
    return response || new Response('Offline game files are unavailable. Reopen online to repair offline support.', {
      status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  })());
});
