// lib/catalog.mjs
function norm(value = "") {
  return String(value).normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}
function compact(value = "") {
  return norm(value).replace(/[\s\-_/|·,，.。:：;；'"“”‘’()（）【】\[\]{}<>《》+&]/g, "");
}
var BRANDS = [
  { name: "\u68EE\u9A6C", aliases: ["\u68EE\u9A6C", "semir"], excludes: ["\u6885\u68EE\u9A6C\u5409\u62C9", "\u9A6C\u5409\u62C9", "maison margiela"] },
  { name: "\u4F18\u8863\u5E93", aliases: ["\u4F18\u8863\u5E93", "uniqlo"] },
  { name: "\u5C0F\u7C73", aliases: ["\u5C0F\u7C73", "xiaomi", "\u7EA2\u7C73", "redmi"], excludes: ["\u5C0F\u7C73\u73E0", "\u5C0F\u7C73\u8FA3"] },
  { name: "\u534E\u4E3A", aliases: ["\u534E\u4E3A", "huawei"] },
  { name: "\u82F9\u679C", aliases: ["\u82F9\u679C", "apple", "iphone", "ipad", "macbook", "airpods"] },
  { name: "\u8010\u514B", aliases: ["\u8010\u514B", "nike"] },
  { name: "\u963F\u8FEA\u8FBE\u65AF", aliases: ["\u963F\u8FEA\u8FBE\u65AF", "adidas"] },
  { name: "\u674E\u5B81", aliases: ["\u674E\u5B81", "lining"] },
  { name: "\u5B89\u8E0F", aliases: ["\u5B89\u8E0F", "anta"] },
  { name: "\u7279\u6B65", aliases: ["\u7279\u6B65", "xtep"] },
  { name: "361\u5EA6", aliases: ["361\xB0", "361\u5EA6"] },
  { name: "\u6CE2\u53F8\u767B", aliases: ["\u6CE2\u53F8\u767B", "bosideng"] },
  { name: "\u592A\u5E73\u9E1F", aliases: ["\u592A\u5E73\u9E1F", "peacebird"] },
  { name: "\u6D77\u6F9C\u4E4B\u5BB6", aliases: ["\u6D77\u6F9C\u4E4B\u5BB6", "hla"] },
  { name: "\u5357\u6781\u4EBA", aliases: ["\u5357\u6781\u4EBA", "nanjiren"] },
  { name: "\u82B1\u82B1\u516C\u5B50", aliases: ["\u82B1\u82B1\u516C\u5B50", "playboy"] },
  { name: "\u56DE\u529B", aliases: ["\u56DE\u529B", "warrior"] },
  { name: "\u5321\u5A01", aliases: ["\u5321\u5A01", "converse"] },
  { name: "\u8303\u65AF", aliases: ["\u8303\u65AF", "vans"] },
  { name: "\u65B0\u767E\u4F26", aliases: ["\u65B0\u767E\u4F26", "new balance"] },
  { name: "\u65AF\u51EF\u5947", aliases: ["\u65AF\u51EF\u5947", "skechers"] },
  { name: "\u4E9A\u745F\u58EB", aliases: ["\u4E9A\u745F\u58EB", "asics"] },
  { name: "\u9A86\u9A7C", aliases: ["\u9A86\u9A7C", "camel"] },
  { name: "\u8549\u5185", aliases: ["\u8549\u5185", "bananain"] },
  { name: "\u8549\u4E0B", aliases: ["\u8549\u4E0B", "beneunder"] },
  { name: "\u7F8E\u7684", aliases: ["\u7F8E\u7684", "midea"] },
  { name: "\u683C\u529B", aliases: ["\u683C\u529B", "gree"] },
  { name: "\u6D77\u5C14", aliases: ["\u6D77\u5C14", "haier"] },
  { name: "\u897F\u95E8\u5B50", aliases: ["\u897F\u95E8\u5B50", "siemens"] },
  { name: "\u4E5D\u9633", aliases: ["\u4E5D\u9633", "joyoung"] },
  { name: "\u82CF\u6CCA\u5C14", aliases: ["\u82CF\u6CCA\u5C14", "supor"] },
  { name: "\u6234\u68EE", aliases: ["\u6234\u68EE", "dyson"] },
  { name: "\u98DE\u5229\u6D66", aliases: ["\u98DE\u5229\u6D66", "philips"] },
  { name: "\u677E\u4E0B", aliases: ["\u677E\u4E0B", "panasonic"] },
  { name: "\u7D22\u5C3C", aliases: ["\u7D22\u5C3C", "sony"] },
  { name: "\u4E09\u661F", aliases: ["\u4E09\u661F", "samsung"] },
  { name: "\u8054\u60F3", aliases: ["\u8054\u60F3", "lenovo"] },
  { name: "\u6234\u5C14", aliases: ["\u6234\u5C14", "dell"] },
  { name: "\u7F57\u6280", aliases: ["\u7F57\u6280", "logitech"] },
  { name: "\u5B89\u514B", aliases: ["\u5B89\u514B", "anker"] },
  { name: "\u7EFF\u8054", aliases: ["\u7EFF\u8054", "ugreen"] },
  { name: "\u500D\u601D", aliases: ["\u500D\u601D", "baseus"] },
  { name: "\u6B27\u83B1\u96C5", aliases: ["\u6B27\u83B1\u96C5", "loreal", "l'or\xE9al"] },
  { name: "\u5170\u853B", aliases: ["\u5170\u853B", "lancome"] },
  { name: "\u96C5\u8BD7\u5170\u9EDB", aliases: ["\u96C5\u8BD7\u5170\u9EDB", "estee lauder"] },
  { name: "\u73C0\u83B1\u96C5", aliases: ["\u73C0\u83B1\u96C5", "proya"] },
  { name: "\u8587\u8BFA\u5A1C", aliases: ["\u8587\u8BFA\u5A1C", "winona"] },
  { name: "\u4E09\u53EA\u677E\u9F20", aliases: ["\u4E09\u53EA\u677E\u9F20", "three squirrels"] },
  { name: "\u826F\u54C1\u94FA\u5B50", aliases: ["\u826F\u54C1\u94FA\u5B50", "bestore"] },
  { name: "\u767E\u8349\u5473", aliases: ["\u767E\u8349\u5473", "baicaowei"] },
  { name: "\u519C\u592B\u5C71\u6CC9", aliases: ["\u519C\u592B\u5C71\u6CC9", "nongfu"] },
  { name: "\u4F0A\u5229", aliases: ["\u4F0A\u5229", "yili"] },
  { name: "\u8499\u725B", aliases: ["\u8499\u725B", "mengniu"] },
  { name: "\u96C0\u5DE2", aliases: ["\u96C0\u5DE2", "nestle"] },
  { name: "\u661F\u5DF4\u514B", aliases: ["\u661F\u5DF4\u514B", "starbucks"] },
  { name: "\u4E94\u7CAE\u6DB2", aliases: ["\u4E94\u7CAE\u6DB2"] },
  { name: "\u8305\u53F0", aliases: ["\u8305\u53F0", "moutai"] }
];
var CATEGORIES = [
  { key: "down", label: "\u7FBD\u7ED2\u670D", query: ["\u7FBD\u7ED2\u670D", "\u7FBD\u7ED2\u8863", "\u7FBD\u7ED2\u5916\u5957", "\u7FBD\u7ED2\u9A6C\u7532", "\u7FBD\u7ED2"] },
  { key: "outerwear", label: "\u5916\u5957/\u5939\u514B", query: ["\u5939\u514B", "\u8304\u514B", "\u5916\u5957", "\u98CE\u8863", "\u5927\u8863", "\u68C9\u670D", "\u51B2\u950B\u8863", "\u68D2\u7403\u670D", "\u897F\u88C5", "\u897F\u670D", "\u76AE\u8863"] },
  { key: "dress", label: "\u88D9\u88C5", query: ["\u8FDE\u8863\u88D9", "\u534A\u8EAB\u88D9", "\u534A\u88D9", "\u540A\u5E26\u88D9", "\u767E\u8936\u88D9", "\u5305\u81C0\u88D9", "\u77ED\u88D9", "\u957F\u88D9", "\u88D9\u5B50"] },
  { key: "pants", label: "\u88E4\u88C5", query: ["\u725B\u4ED4\u88E4", "\u4F11\u95F2\u88E4", "\u8FD0\u52A8\u88E4", "\u5DE5\u88C5\u88E4", "\u9614\u817F\u88E4", "\u675F\u811A\u88E4", "\u76F4\u7B52\u88E4", "\u897F\u88E4", "\u536B\u88E4", "\u77ED\u88E4", "\u88E4\u5B50"] },
  { key: "underwear", label: "\u5185\u8863", query: ["\u4FDD\u6696\u5185\u8863", "\u5185\u8863", "\u5185\u88E4", "\u6587\u80F8", "\u80F8\u7F69", "\u79CB\u8863", "\u79CB\u88E4"] },
  { key: "socks", label: "\u889C\u5B50", query: ["\u889C\u5B50", "\u8239\u889C", "\u4E2D\u7B52\u889C", "\u957F\u889C", "\u77ED\u889C"] },
  { key: "sleepwear", label: "\u7761\u8863/\u5BB6\u5C45\u670D", query: ["\u7761\u8863", "\u5BB6\u5C45\u670D", "\u7761\u88D9", "\u7761\u888D"] },
  { key: "tshirt", label: "T\u6064", query: ["t\u6064", "\u77ED\u8896t\u6064", "\u957F\u8896t\u6064", "\u4F53\u6064"] },
  { key: "hoodie", label: "\u536B\u8863", query: ["\u536B\u8863", "\u8FDE\u5E3D\u536B\u8863", "\u5706\u9886\u536B\u8863"] },
  { key: "knit", label: "\u9488\u7EC7\u886B/\u6BDB\u8863", query: ["\u9488\u7EC7\u5F00\u886B", "\u9488\u7EC7\u886B", "\u7F8A\u6BDB\u886B", "\u7F8A\u7ED2\u886B", "\u6BDB\u8863", "\u6BDB\u886B", "\u5F00\u886B"] },
  { key: "vest", label: "\u9A6C\u7532", query: ["\u9A6C\u7532", "\u80CC\u5FC3"] },
  { key: "shirt", label: "\u886C\u886B", query: ["\u886C\u886B", "\u886C\u8863"] },
  { key: "shoes", label: "\u978B\u9774", query: ["\u8FD0\u52A8\u978B", "\u8DD1\u6B65\u978B", "\u5E06\u5E03\u978B", "\u8001\u7239\u978B", "\u9AD8\u8DDF\u978B", "\u677F\u978B", "\u7403\u978B", "\u4F11\u95F2\u978B", "\u76AE\u978B", "\u9774\u5B50", "\u51C9\u978B", "\u62D6\u978B", "\u978B\u5B50"] },
  { key: "bag", label: "\u7BB1\u5305", query: ["\u53CC\u80A9\u5305", "\u80CC\u5305", "\u4E66\u5305", "\u624B\u63D0\u5305", "\u5355\u80A9\u5305", "\u659C\u630E\u5305", "\u6258\u7279\u5305", "\u94B1\u5305", "\u624B\u62FF\u5305", "\u65C5\u884C\u5305", "\u884C\u674E\u7BB1", "\u62C9\u6746\u7BB1", "\u7535\u8111\u5305", "\u5973\u5305", "\u7537\u5305", "\u5305\u888B", "\u5305\u5305"] },
  { key: "hat", label: "\u5E3D\u5B50", query: ["\u68D2\u7403\u5E3D", "\u9E2D\u820C\u5E3D", "\u6E14\u592B\u5E3D", "\u6BDB\u7EBF\u5E3D", "\u9488\u7EC7\u5E3D", "\u906E\u9633\u5E3D", "\u5E3D\u5B50"] },
  { key: "scarf", label: "\u56F4\u5DFE", query: ["\u56F4\u5DFE", "\u62AB\u80A9"] },
  { key: "belt", label: "\u8170\u5E26", query: ["\u8170\u5E26", "\u76AE\u5E26"] },
  { key: "glasses", label: "\u773C\u955C/\u58A8\u955C", query: ["\u58A8\u955C", "\u592A\u9633\u955C", "\u773C\u955C"] },
  { key: "phonecase", label: "\u624B\u673A\u58F3/\u819C", query: ["\u624B\u673A\u58F3", "\u624B\u673A\u5957", "\u624B\u673A\u819C", "\u94A2\u5316\u819C"] },
  { key: "phone", label: "\u624B\u673A", query: ["\u667A\u80FD\u624B\u673A", "\u624B\u673A"] },
  { key: "tablet", label: "\u5E73\u677F", query: ["\u5E73\u677F\u7535\u8111", "\u5E73\u677F", "ipad"] },
  { key: "laptop", label: "\u7535\u8111", query: ["\u7B14\u8BB0\u672C\u7535\u8111", "\u6E38\u620F\u672C", "\u8F7B\u8584\u672C", "\u53F0\u5F0F\u673A", "macbook"] },
  { key: "headset", label: "\u8033\u673A", query: ["\u84DD\u7259\u8033\u673A", "\u5934\u6234\u5F0F\u8033\u673A", "\u964D\u566A\u8033\u673A", "\u8033\u673A", "\u8033\u9EA6"] },
  { key: "powerbank", label: "\u5145\u7535\u5B9D", query: ["\u5145\u7535\u5B9D", "\u79FB\u52A8\u7535\u6E90"] },
  { key: "charger", label: "\u5145\u7535\u5668/\u7EBF", query: ["\u5145\u7535\u5668", "\u5145\u7535\u5934", "\u6C2E\u5316\u9553", "\u6570\u636E\u7EBF", "\u5145\u7535\u7EBF"] },
  { key: "smartwatch", label: "\u667A\u80FD\u7A7F\u6234", query: ["\u667A\u80FD\u624B\u8868", "\u7535\u8BDD\u624B\u8868", "\u667A\u80FD\u624B\u73AF", "\u624B\u73AF"] },
  { key: "watch", label: "\u624B\u8868", query: ["\u673A\u68B0\u8868", "\u77F3\u82F1\u8868", "\u624B\u8868", "\u8155\u8868"] },
  { key: "speaker", label: "\u97F3\u7BB1", query: ["\u84DD\u7259\u97F3\u7BB1", "\u667A\u80FD\u97F3\u7BB1", "\u97F3\u7BB1", "\u97F3\u54CD"] },
  { key: "keyboard", label: "\u952E\u76D8", query: ["\u673A\u68B0\u952E\u76D8", "\u952E\u76D8"] },
  { key: "mouse", label: "\u9F20\u6807", query: ["\u9F20\u6807"] },
  { key: "mouseacc", label: "\u9F20\u6807\u914D\u4EF6", query: ["\u9F20\u6807\u57AB", "\u9F20\u6807\u8D34", "\u9F20\u6807\u811A\u8D34", "\u9F20\u6807\u9632\u6ED1\u8D34"] },
  { key: "camera", label: "\u76F8\u673A", query: ["\u5FAE\u5355", "\u5355\u53CD", "\u62CD\u7ACB\u5F97", "\u76F8\u673A"] },
  { key: "monitor", label: "\u663E\u793A\u5668", query: ["\u663E\u793A\u5668"] },
  { key: "tv", label: "\u7535\u89C6", query: ["\u7535\u89C6\u673A", "\u7535\u89C6", "\u6295\u5F71\u4EEA"] },
  { key: "aircon", label: "\u7A7A\u8C03", query: ["\u7A7A\u8C03"] },
  { key: "fridge", label: "\u51B0\u7BB1", query: ["\u51B0\u7BB1"] },
  { key: "washer", label: "\u6D17\u8863\u673A", query: ["\u6D17\u70D8\u4E00\u4F53\u673A", "\u5E72\u8863\u673A", "\u6D17\u8863\u673A"] },
  { key: "ricecooker", label: "\u7535\u996D\u7172", query: ["\u7535\u996D\u7172", "\u7535\u996D\u9505"] },
  { key: "airfryer", label: "\u7A7A\u6C14\u70B8\u9505", query: ["\u7A7A\u6C14\u70B8\u9505"] },
  { key: "kettle", label: "\u7535\u6C34\u58F6", query: ["\u7535\u6C34\u58F6", "\u70E7\u6C34\u58F6", "\u6052\u6E29\u58F6", "\u517B\u751F\u58F6"] },
  { key: "hairdryer", label: "\u5439\u98CE\u673A", query: ["\u5439\u98CE\u673A"] },
  { key: "shaver", label: "\u5243\u987B\u5200", query: ["\u5243\u987B\u5200"] },
  { key: "vacuum", label: "\u6E05\u6D01\u7535\u5668", query: ["\u626B\u5730\u673A\u5668\u4EBA", "\u626B\u5730\u673A", "\u6D17\u5730\u673A", "\u5438\u5C18\u5668"] },
  { key: "humidifier", label: "\u52A0\u6E7F\u5668", query: ["\u52A0\u6E7F\u5668"] },
  { key: "heater", label: "\u53D6\u6696\u5668", query: ["\u53D6\u6696\u5668", "\u6696\u98CE\u673A", "\u7535\u6696\u5668"] },
  { key: "fan", label: "\u98CE\u6247", query: ["\u5FAA\u73AF\u6247", "\u7535\u98CE\u6247", "\u98CE\u6247"] },
  { key: "purifier", label: "\u51C0\u5316/\u51C0\u6C34", query: ["\u7A7A\u6C14\u51C0\u5316\u5668", "\u51C0\u6C34\u5668"] },
  { key: "microwave", label: "\u5FAE\u6CE2\u7089/\u70E4\u7BB1", query: ["\u5FAE\u6CE2\u7089", "\u7535\u70E4\u7BB1", "\u70E4\u7BB1"] },
  { key: "induction", label: "\u7535\u78C1\u7089", query: ["\u7535\u78C1\u7089"] },
  { key: "blender", label: "\u6599\u7406\u673A", query: ["\u7834\u58C1\u673A", "\u69A8\u6C41\u673A", "\u8C46\u6D46\u673A", "\u6599\u7406\u673A"] },
  { key: "lipstick", label: "\u53E3\u7EA2", query: ["\u53E3\u7EA2", "\u5507\u91C9", "\u5507\u818F"] },
  { key: "perfume", label: "\u9999\u6C34", query: ["\u9999\u6C34", "\u9999\u6C1B"] },
  { key: "skincare", label: "\u62A4\u80A4", query: ["\u9762\u971C", "\u7CBE\u534E", "\u6C34\u4E73", "\u4E73\u6DB2", "\u723D\u80A4\u6C34", "\u62A4\u80A4"] },
  { key: "facialmask", label: "\u9762\u819C", query: ["\u9762\u819C"] },
  { key: "sunscreen", label: "\u9632\u6652", query: ["\u9632\u6652\u971C", "\u9632\u6652"] },
  { key: "shampoo", label: "\u6D17\u53D1\u62A4\u53D1", query: ["\u6D17\u53D1\u6C34", "\u6D17\u53D1\u9732", "\u62A4\u53D1\u7D20"] },
  { key: "bodywash", label: "\u6C90\u6D74\u9732", query: ["\u6C90\u6D74\u9732", "\u6C90\u6D74\u4E73"] },
  { key: "toothpaste", label: "\u7259\u818F", query: ["\u7259\u818F"] },
  { key: "laundry", label: "\u6D17\u8863\u6DB2", query: ["\u6D17\u8863\u6DB2", "\u6D17\u8863\u51DD\u73E0", "\u6D17\u8863\u7C89"] },
  { key: "tissue", label: "\u7EB8\u54C1", query: ["\u7EB8\u5DFE", "\u62BD\u7EB8", "\u5377\u7EB8", "\u6E7F\u5DFE"] },
  { key: "sanitary", label: "\u536B\u751F\u5DFE", query: ["\u536B\u751F\u5DFE"] },
  { key: "milk", label: "\u725B\u5976\u4E73\u54C1", query: ["\u7EAF\u725B\u5976", "\u725B\u5976", "\u9178\u5976"] },
  { key: "coffee", label: "\u5496\u5561", query: ["\u901F\u6EB6\u5496\u5561", "\u5496\u5561\u8C46", "\u5496\u5561\u6DB2", "\u5496\u5561"] },
  { key: "snack", label: "\u96F6\u98DF", query: ["\u96F6\u98DF", "\u85AF\u7247", "\u997C\u5E72", "\u7CD6\u679C"] },
  { key: "nuts", label: "\u575A\u679C", query: ["\u575A\u679C", "\u6838\u6843", "\u8170\u679C", "\u5DF4\u65E6\u6728"] },
  { key: "chocolate", label: "\u5DE7\u514B\u529B", query: ["\u5DE7\u514B\u529B"] },
  { key: "drink", label: "\u996E\u6599", query: ["\u996E\u6599", "\u679C\u6C41", "\u6C7D\u6C34", "\u53EF\u4E50", "\u6C14\u6CE1\u6C34"] },
  { key: "water", label: "\u996E\u7528\u6C34", query: ["\u77FF\u6CC9\u6C34", "\u996E\u7528\u6C34"] },
  { key: "baijiu", label: "\u767D\u9152", query: ["\u767D\u9152", "\u9171\u9999\u9152"] },
  { key: "beer", label: "\u5564\u9152", query: ["\u5564\u9152"] },
  { key: "tea", label: "\u8336\u53F6", query: ["\u8336\u53F6", "\u7EFF\u8336", "\u7EA2\u8336", "\u4E4C\u9F99\u8336"] },
  { key: "rice", label: "\u5927\u7C73", query: ["\u4E1C\u5317\u5927\u7C73", "\u5927\u7C73"] },
  { key: "oil", label: "\u98DF\u7528\u6CB9", query: ["\u98DF\u7528\u6CB9", "\u82B1\u751F\u6CB9", "\u83DC\u7C7D\u6CB9", "\u6A44\u6984\u6CB9"] },
  { key: "milkpowder", label: "\u5976\u7C89", query: ["\u5A74\u5E7C\u513F\u5976\u7C89", "\u5976\u7C89"] },
  { key: "diaper", label: "\u7EB8\u5C3F\u88E4", query: ["\u7EB8\u5C3F\u88E4", "\u5C3F\u4E0D\u6E7F"] },
  { key: "toy", label: "\u73A9\u5177", query: ["\u79EF\u6728", "\u4E50\u9AD8", "\u73A9\u5177"] },
  { key: "plush", label: "\u6BDB\u7ED2\u73A9\u5177", query: ["\u6BDB\u7ED2\u73A9\u5177", "\u6BDB\u7ED2\u516C\u4ED4", "\u6BDB\u7ED2\u73A9\u5076", "\u6BDB\u7ED2\u6302\u4EF6", "\u516C\u4ED4", "\u73A9\u5076", "\u5A03\u5A03"] },
  { key: "catfood", label: "\u732B\u7CAE", query: ["\u732B\u7CAE", "\u732B\u7802"] },
  { key: "dogfood", label: "\u72D7\u7CAE", query: ["\u72D7\u7CAE", "\u72D7\u96F6\u98DF"] },
  { key: "pillow", label: "\u6795\u5934", query: ["\u6795\u5934", "\u6795\u82AF"] },
  { key: "bedding", label: "\u5E8A\u54C1", query: ["\u56DB\u4EF6\u5957", "\u5E8A\u4E0A\u7528\u54C1", "\u88AB\u5B50", "\u88AB\u82AF", "\u5E8A\u5355", "\u88AB\u5957"] },
  { key: "mattress", label: "\u5E8A\u57AB", query: ["\u5E8A\u57AB"] },
  { key: "towel", label: "\u6BDB\u5DFE", query: ["\u6BDB\u5DFE", "\u6D74\u5DFE"] },
  { key: "storage", label: "\u6536\u7EB3", query: ["\u6536\u7EB3\u7BB1", "\u6536\u7EB3\u76D2", "\u6536\u7EB3\u888B", "\u6574\u7406\u7BB1"] },
  { key: "cup", label: "\u676F\u5B50", query: ["\u4FDD\u6E29\u676F", "\u968F\u884C\u676F", "\u5438\u7BA1\u676F", "\u9A6C\u514B\u676F", "\u6C34\u676F", "\u676F\u5B50"] },
  { key: "umbrella", label: "\u96E8\u4F1E", query: ["\u6674\u96E8\u4F1E", "\u906E\u9633\u4F1E", "\u96E8\u4F1E"] },
  { key: "lamp", label: "\u706F\u5177", query: ["\u53F0\u706F", "\u843D\u5730\u706F", "\u5438\u9876\u706F"] },
  { key: "mop", label: "\u6E05\u6D01\u5DE5\u5177", query: ["\u5E73\u677F\u62D6\u628A", "\u62D6\u628A", "\u626B\u628A"] },
  { key: "trashbag", label: "\u5783\u573E\u888B", query: ["\u5783\u573E\u888B"] },
  { key: "yoga", label: "\u745C\u4F3D", query: ["\u745C\u4F3D\u57AB", "\u745C\u4F3D"] },
  { key: "dumbbell", label: "\u54D1\u94C3", query: ["\u54D1\u94C3", "\u58F6\u94C3"] },
  { key: "tent", label: "\u9732\u8425", query: ["\u5E10\u7BF7", "\u5929\u5E55", "\u9732\u8425"] },
  { key: "bike", label: "\u9A91\u884C", query: ["\u81EA\u884C\u8F66", "\u9A91\u884C"] },
  { key: "helmet", label: "\u5934\u76D4", query: ["\u5934\u76D4"] },
  { key: "swim", label: "\u6CF3\u5177", query: ["\u6CF3\u955C", "\u6CF3\u8863", "\u6CF3\u5E3D"] }
];
var CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.key, c]));
var APPAREL_KEYS = /* @__PURE__ */ new Set(["down", "outerwear", "dress", "pants", "underwear", "socks", "sleepwear", "tshirt", "hoodie", "knit", "vest", "shirt", "shoes"]);
var SLEEVE_KEYS = /* @__PURE__ */ new Set(["down", "outerwear", "tshirt", "hoodie", "knit", "shirt", "dress"]);
var QUERY_INDEX = CATEGORIES.flatMap((c) => c.query.map((kw) => ({ key: c.key, keyword: kw }))).sort((a, b) => b.keyword.length - a.keyword.length);
function detectCategoryFromQuery(text) {
  const q = compact(text);
  if (!q) return null;
  for (const entry of QUERY_INDEX) {
    if (q.includes(compact(entry.keyword))) return entry;
  }
  return null;
}
function aliasInText(alias, text) {
  const a = norm(alias);
  if (!a) return false;
  if (/^[a-z0-9°]+$/.test(a)) {
    const escaped = a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i").test(text);
  }
  return compact(text).includes(compact(a));
}
function matchBrandInText(text) {
  const t = norm(text);
  let best = null;
  for (const brand of BRANDS) {
    if (brand.excludes?.some((ex) => compact(t).includes(compact(ex)))) continue;
    for (const alias of brand.aliases) {
      if (aliasInText(alias, t) && (!best || alias.length > best.alias.length)) {
        best = { name: brand.name, alias, brand };
      }
    }
  }
  return best;
}
function itemMatchesBrand(title, brand) {
  if (!brand) return true;
  const t = norm(title);
  if (brand.excludes?.some((ex) => compact(t).includes(compact(ex)))) return false;
  const fitIndex = t.indexOf("\u9002\u7528");
  return brand.aliases.some((alias) => {
    if (!aliasInText(alias, t)) return false;
    if (fitIndex < 0) return true;
    const a = norm(alias);
    const firstIndex = /^[a-z0-9°]+$/.test(a) ? t.search(new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`, "i")) : t.indexOf(a);
    return firstIndex >= 0 && firstIndex < fitIndex;
  });
}
function detectItemCategory(title) {
  const t = norm(title);
  const has = (re) => re.test(t);
  if (has(/手机壳|手机套|手机膜|钢化膜/)) return "phonecase";
  if (has(/电脑包/)) return "bag";
  if (has(/毛绒玩具|毛绒公仔|毛绒玩偶|毛绒挂件|毛绒娃娃|公仔|玩偶|布偶/) && !has(/娃衣|娃用|配件|保护套|保护壳|收纳|展示盒|防尘罩|公仔面|拖鞋|凉鞋|鞋|帽|围巾|手套|袜|外套|卫衣|衬衫|t恤|裤|裙|睡衣|家居服|逗猫|猫薄荷|猫玩具|宠物|磨牙|响纸/)) return "plush";
  if (has(/羽绒/)) return "down";
  if (has(/夹克|茄克|风衣|大衣|棉服|冲锋衣|棒球服|西装|西服|皮衣/)) return "outerwear";
  if (has(/内裤|文胸|胸罩|保暖内衣|秋衣|秋裤|内衣/)) return "underwear";
  if (has(/裤/)) return "pants";
  if (has(/连衣裙|半身裙|半裙|百褶裙|吊带裙|包臀裙|短裙|长裙|裙子|裙/)) return "dress";
  if (has(/睡衣|家居服|睡裙|睡袍/)) return "sleepwear";
  if (has(/t恤|tee/)) return "tshirt";
  if (has(/卫衣/)) return "hoodie";
  if (has(/针织衫|毛衣|毛衫|开衫|羊毛衫|羊绒衫|套头衫|针织/) && !has(/帽|围巾|手套|袜/)) return "knit";
  if (has(/马甲|背心/)) return "vest";
  if (has(/衬衫|衬衣/)) return "shirt";
  if (has(/外套/)) return "outerwear";
  if (has(/长袖|短袖|打底衫|打底上衣|打底t恤|内搭/)) return "tshirt";
  if (has(/袜/)) return "socks";
  if (has(/帽/)) return "hat";
  if (has(/围巾|披肩/)) return "scarf";
  if (has(/腰带|皮带/)) return "belt";
  if (has(/墨镜|太阳镜|眼镜/)) return "glasses";
  if (has(/双肩包|背包|书包|手提包|单肩包|斜挎包|胸包|腰包|托特包|钱包|手拿包|旅行包|行李箱|拉杆箱|女包|男包|包包|包袋/)) return "bag";
  if (has(/运动鞋|跑步鞋|板鞋|球鞋|休闲鞋|皮鞋|帆布鞋|老爹鞋|高跟鞋|凉鞋|拖鞋|靴|鞋/)) return "shoes";
  if (has(/充电宝|移动电源|便携电源/) && !has(/数据线|充电线|充电宝线|保护套|硅胶套|保护壳|收纳包|挂绳|贴膜|小夜灯|夜灯|台灯|键盘灯|手电筒|露营灯|快充头|充电头|充电器|插头|适配器|支架|三脚架|直播|声卡|手机夹|夹子|固定夹/)) return "powerbank";
  if (has(/充电器|充电头|氮化镓|数据线|充电线/)) return "charger";
  if (has(/耳机|耳麦/)) return "headset";
  const mouseMain = t.replace(/鼠标(?:垫|贴|脚贴|脚垫|防滑贴|腕垫|护腕)/g, "");
  if (/鼠标/.test(mouseMain)) return "mouse";
  if (has(/鼠标(垫|贴|脚贴|脚垫|防滑贴|腕垫|护腕)/)) return "mouseacc";
  const keyboardMain = t.replace(/键盘(?:膜|贴|保护膜|清洁|刷|托|腕托|支架)/g, "");
  if (/键盘/.test(keyboardMain)) return "keyboard";
  if (has(/键盘(膜|贴|保护膜|清洁|刷|托|腕托|支架)/)) return null;
  if (has(/智能手表|电话手表|智能手环|手环/)) return "smartwatch";
  if (has(/手表|机械表|石英表|腕表/)) return "watch";
  if (has(/笔记本电脑|游戏本|轻薄本|台式机|macbook|thinkpad/)) return "laptop";
  if (has(/ipad/) || has(/平板/) && !has(/拖把|支架|保护套|钢化膜/)) return "tablet";
  if (has(/手机/)) return "phone";
  if (has(/音箱|音响/)) return "speaker";
  if (has(/相机|微单|单反|拍立得/)) return "camera";
  if (has(/显示器/)) return "monitor";
  if (has(/电视机|电视|投影仪/)) return "tv";
  if (has(/空调/)) return "aircon";
  if (has(/冰箱/)) return "fridge";
  if (has(/洗烘一体机|干衣机|洗衣机/)) return "washer";
  if (has(/电饭煲|电饭锅/)) return "ricecooker";
  if (has(/空气炸锅/)) return "airfryer";
  if (has(/电水壶|烧水壶|恒温壶|养生壶/)) return "kettle";
  if (has(/吹风机/)) return "hairdryer";
  if (has(/剃须刀/)) return "shaver";
  if (has(/扫地机器人|扫地机|洗地机|吸尘器/)) return "vacuum";
  if (has(/加湿器/)) return "humidifier";
  if (has(/取暖器|暖风机|电暖器/)) return "heater";
  if (has(/循环扇|电风扇|风扇/)) return "fan";
  if (has(/空气净化器|净水器/)) return "purifier";
  if (has(/微波炉|电烤箱|烤箱/)) return "microwave";
  if (has(/电磁炉/)) return "induction";
  if (has(/破壁机|榨汁机|豆浆机|料理机/)) return "blender";
  if (has(/口红|唇釉|唇膏/)) return "lipstick";
  if (has(/香水|香氛/)) return "perfume";
  if (has(/面膜/)) return "facialmask";
  if (has(/防晒霜|防晒/)) return "sunscreen";
  if (has(/面霜|精华|水乳|乳液|爽肤水|护肤/)) return "skincare";
  if (has(/洗发水|洗发露|护发素/)) return "shampoo";
  if (has(/沐浴露|沐浴乳/)) return "bodywash";
  if (has(/牙膏/)) return "toothpaste";
  if (has(/洗衣液|洗衣凝珠|洗衣粉/)) return "laundry";
  if (has(/纸巾|抽纸|卷纸|湿巾/)) return "tissue";
  if (has(/卫生巾/)) return "sanitary";
  if (has(/纯牛奶|牛奶|酸奶/)) return "milk";
  if (/咖啡/.test(t.replace(/咖啡(?:色|棕|灰|黑|白|粉|绿|蓝|黄|红|米|驼|咖)/g, ""))) return "coffee";
  if (has(/零食|薯片|饼干|糖果/)) return "snack";
  if (has(/坚果|核桃|腰果|巴旦木/)) return "nuts";
  if (has(/巧克力/)) return "chocolate";
  if (has(/饮料|果汁|汽水|可乐|气泡水/)) return "drink";
  if (has(/矿泉水|饮用水/)) return "water";
  if (has(/白酒|酱香酒/)) return "baijiu";
  if (has(/啤酒/)) return "beer";
  if (has(/茶叶|绿茶|红茶|乌龙茶/)) return "tea";
  if (has(/东北大米|大米/)) return "rice";
  if (has(/食用油|花生油|菜籽油|橄榄油/)) return "oil";
  if (has(/奶粉/)) return "milkpowder";
  if (has(/纸尿裤|尿不湿/)) return "diaper";
  if (has(/积木|乐高|玩具/)) return "toy";
  if (has(/猫粮|猫砂/)) return "catfood";
  if (has(/狗粮|狗零食/)) return "dogfood";
  if (has(/枕头|枕芯/)) return "pillow";
  if (has(/四件套|床上用品|被子|被芯|床单|被套/)) return "bedding";
  if (has(/床垫/)) return "mattress";
  if (has(/毛巾|浴巾/)) return "towel";
  if (has(/收纳箱|收纳盒|收纳袋|整理箱/)) return "storage";
  if (has(/保温杯|随行杯|吸管杯|马克杯|水杯|杯子/)) return "cup";
  if (has(/晴雨伞|遮阳伞|雨伞/)) return "umbrella";
  if (has(/台灯|落地灯|吸顶灯/)) return "lamp";
  if (has(/平板拖把|拖把|扫把/)) return "mop";
  if (has(/垃圾袋/)) return "trashbag";
  if (has(/瑜伽垫|瑜伽/)) return "yoga";
  if (has(/哑铃|壶铃/)) return "dumbbell";
  if (has(/帐篷|天幕|露营/)) return "tent";
  if (has(/自行车|骑行/)) return "bike";
  if (has(/头盔/)) return "helmet";
  if (has(/泳镜|泳衣|泳帽/)) return "swim";
  return null;
}
function extractAttrs(title) {
  const t = norm(title);
  let audience = "any";
  if (/童装|男童|女童|儿童|婴幼|宝宝|小童|大童|baby|toddler|kids/.test(t)) audience = "kids";
  else {
    const male = /男/.test(t);
    const female = /女/.test(t);
    if (male && !female) audience = "men";
    else if (female && !male) audience = "women";
  }
  let sleeve = "unknown";
  const long = /长袖/.test(t);
  const short = /短袖/.test(t);
  if (long && !short) sleeve = "long";
  else if (short && !long) sleeve = "short";
  return { audience, sleeve };
}

// extension/lib/mmb-shim.mjs
var SOURCE = {
  name: "\u6D4F\u89C8\u5668\u9875\u9762\u5B9E\u65F6\u8BFB\u53D6",
  short: "\u9875\u9762\u8BFB\u53D6",
  url: ""
};
var DealsSourceError = class extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = "DealsSourceError";
    this.status = status;
  }
};
function platformOfMall(text) {
  const s = String(text || "");
  if (/京东|jd\.com/i.test(s)) return "jd";
  if (/天猫|淘宝|tmall|taobao/i.test(s)) return "taobao";
  return null;
}
async function fetchDeals() {
  throw new DealsSourceError("\u6D4F\u89C8\u5668\u6269\u5C55\u4E0D\u76F4\u63A5\u6293\u53D6\u5916\u90E8\u6570\u636E\u6E90", 501);
}

// lib/compare.mjs
var PLATFORM_LABELS = {
  taobao: { full: "\u6DD8\u5B9D / \u5929\u732B", short: "\u6DD8\u5B9D" },
  jd: { full: "\u4EAC\u4E1C", short: "\u4EAC\u4E1C" }
};
var MAX_PAGES_TOTAL = 12;
var MATCHED_LIMIT = 30;
var OTHER_LIMIT = 12;
var MIN_SHOP_REVIEWS = 200;
var TRUSTED_SHOP_RE = /旗舰店|官方店|官方旗舰|自营|天猫自营|天猫超市|百亿补贴/;
var NON_NEW_RE = /二手|2手|官翻|官方翻新|翻新|翻修|官换|官保|资源机|权益机|演示机|展示机|样机|体验机|试用|试用品|出租|租赁|押金|夺宝岛|备件库|拍拍|拆封|拆包|拆过|拆了|开封|拆机|拆盒|已拆|无盒|裸机|准新|微瑕|瑕疵|划痕|磕碰|磨损|成色|成新|非全新|(?:99|98|97|96|95|94|93|92|91|90)新/;
var MODEL_TOKEN_RE = /^[a-z]{1,4}\d{2,5}[a-z]{0,3}$/;
function isNonNewItem(raw) {
  if (!raw) return false;
  const text = norm([raw.title, raw.shop, raw.mall].filter(Boolean).join(" "));
  const cleaned = text.replace(/全新未拆封?|未拆封?|未开封/g, "");
  return NON_NEW_RE.test(cleaned);
}
function shopRatingOf(raw) {
  if (!raw || raw.shopRating === void 0 || raw.shopRating === null || raw.shopRating === "") return null;
  const v = Number(raw.shopRating);
  return Number.isFinite(v) && v > 0 ? v : null;
}
function isLowRatedShop(raw) {
  const rating = shopRatingOf(raw);
  return rating !== null && rating < 4.5;
}
function shopReviewsOf(raw) {
  if (!raw || raw.shopReviews === void 0 || raw.shopReviews === null || raw.shopReviews === "") return null;
  const v = Number(raw.shopReviews);
  return Number.isFinite(v) && v >= 0 ? v : null;
}
function isTrustedShop(raw) {
  if (!raw) return false;
  const shopText = norm([raw.shop, raw.mall].filter(Boolean).join(" "));
  return TRUSTED_SHOP_RE.test(shopText);
}
function isLowReviewShop(raw) {
  const count = shopReviewsOf(raw);
  return count !== null && count < MIN_SHOP_REVIEWS && !isTrustedShop(raw);
}
function isOrderedSubsequence(needle, haystack) {
  let i = 0;
  for (const ch of haystack) {
    if (ch === needle[i]) i += 1;
    if (i === needle.length) return true;
  }
  return false;
}
function matchesCjkQualifier(item, p) {
  const title = item.searchText || "";
  if (title.includes(p) || isOrderedSubsequence(p, title)) return true;
  const shop = compact([item.shop, item.mall].filter(Boolean).join(""));
  let brandPart = "";
  for (let len = Math.min(p.length - 1, 6); len >= 2; len -= 1) {
    const prefix = p.slice(0, len);
    if (title.includes(prefix) || shop.includes(prefix)) {
      brandPart = prefix;
      break;
    }
  }
  if (!brandPart) return false;
  const rest = p.slice(brandPart.length);
  for (let i = 0; i + 2 <= rest.length; i += 1) {
    if (title.includes(rest.slice(i, i + 2))) return true;
  }
  return false;
}
function matchesQualifierPart(item, part) {
  const p = compact(part);
  if (!p) return false;
  if (!item.searchText.includes(p)) {
    const cjkPhrase = /^[\u4e00-\u9fff]{4,}$/.test(p);
    if (!cjkPhrase || !matchesCjkQualifier(item, p)) return false;
  }
  if (!MODEL_TOKEN_RE.test(p)) return true;
  const text = norm(item.title);
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`(^|[^a-z0-9])${escaped}(?![a-z0-9])`).test(text)) return false;
  if (/\d$/.test(p) && new RegExp(`(^|[^a-z0-9])${escaped}[\\s-]+[ml](?![a-z0-9])`).test(text)) return false;
  if (new RegExp(`(^|[^a-z0-9])${escaped}\\s*/\\s*(?=[a-z0-9])`).test(text)) return false;
  const tokens = text.match(/[a-z]{1,4}\d{2,5}[a-z]{0,3}/g) || [];
  return tokens.every((t) => t === p);
}
var STOP_WORDS = [
  "\u65D7\u8230\u5E97",
  "\u5B98\u65B9",
  "\u6B63\u54C1",
  "\u5305\u90AE",
  "\u65B0\u6B3E",
  "\u7279\u4EF7",
  "\u6E05\u4ED3",
  "\u7206\u6B3E",
  "\u70ED\u5356",
  "\u540C\u6B3E",
  "\u6625\u79CB",
  "\u6625\u5B63",
  "\u590F\u5B63",
  "\u79CB\u5B63",
  "\u51AC\u5B63",
  "\u56DB\u5B63",
  "\u7537\u58EB",
  "\u5973\u58EB",
  "\u7537\u6B3E",
  "\u5973\u6B3E",
  "\u7537\u88C5",
  "\u5973\u88C5",
  "\u7AE5\u88C5",
  "\u513F\u7AE5",
  "\u957F\u8896",
  "\u77ED\u8896",
  "2024",
  "2025",
  "2026",
  "2027",
  "\u7537",
  "\u5973",
  "\u7684",
  "\u6B3E",
  "\u88C5"
].sort((a, b) => b.length - a.length);
function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
function round1(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}
function unique(list) {
  return [...new Set(list.filter(Boolean))];
}
function analyzeQuery(rawQuery) {
  const raw = String(rawQuery || "").replace(/\s+/g, " ").trim();
  const normalized = norm(raw);
  const brandHit = matchBrandInText(normalized);
  const categoryHit = detectCategoryFromQuery(normalized);
  const attrs = extractAttrs(normalized);
  const modelCodes = unique(normalized.match(/\d{6,}/g) || []);
  let residue = compact(normalized);
  const strip = (value) => {
    const c = compact(value);
    if (c) residue = residue.split(c).join("");
  };
  if (brandHit) {
    for (const alias of brandHit.brand.aliases) strip(alias);
  }
  if (categoryHit) {
    strip(categoryHit.keyword);
    for (const kw of CATEGORY_MAP.get(categoryHit.key)?.query || []) strip(kw);
  }
  for (const code of modelCodes) strip(code);
  for (const word of STOP_WORDS) strip(word);
  const qualifiers = residue.split(/[^a-z0-9\u4e00-\u9fff]+/g).filter((part) => part.length >= 2 && !/^\d+$/.test(part));
  for (const q of [...qualifiers]) strip(q);
  return {
    raw,
    normalized,
    brand: brandHit ? { name: brandHit.name, alias: brandHit.alias, brand: brandHit.brand } : null,
    category: categoryHit ? { key: categoryHit.key, keyword: categoryHit.keyword, label: CATEGORY_MAP.get(categoryHit.key)?.label || categoryHit.keyword } : null,
    qualifiers: unique(qualifiers),
    modelCodes,
    explicitAudience: attrs.audience !== "any" ? attrs.audience : null,
    explicitSleeve: attrs.sleeve !== "unknown" ? attrs.sleeve : null
  };
}
function prepareItems(rawItems, brand = null) {
  const map = /* @__PURE__ */ new Map();
  for (const raw of rawItems || []) {
    if (!raw || raw.ended) continue;
    const platform = raw.platform || platformOfMall(raw.mall);
    if (platform !== "taobao" && platform !== "jd") continue;
    if (!raw.title || !Number.isFinite(Number(raw.price)) || Number(raw.price) <= 0) continue;
    if (isNonNewItem(raw)) continue;
    if (isLowRatedShop(raw)) continue;
    if (isLowReviewShop(raw)) continue;
    if (brand && !itemMatchesBrand(raw.title, brand.brand || brand)) continue;
    const categoryKey = raw.categoryHint || detectItemCategory(raw.title);
    const attrs = extractAttrs(raw.title);
    const dedupeKey = `${platform}|${compact(raw.title)}`;
    const item = {
      ...raw,
      platform,
      platformLabel: PLATFORM_LABELS[platform].full,
      price: Number(raw.price),
      categoryKey,
      categoryLabel: categoryKey ? CATEGORY_MAP.get(categoryKey)?.label || categoryKey : null,
      audience: attrs.audience,
      sleeve: attrs.sleeve,
      searchText: compact(raw.title),
      dedupeKey
    };
    const prev = map.get(dedupeKey);
    if (!prev || item.price < prev.price - 1e-3) map.set(dedupeKey, item);
  }
  return [...map.values()].sort((a, b) => a.price - b.price);
}
function attrLabel(item) {
  const audience = { men: "\u7537\u6B3E", women: "\u5973\u6B3E", kids: "\u7AE5\u88C5", any: "" }[item.audience] ?? "";
  const sleeve = SLEEVE_KEYS.has(item.categoryKey) && item.sleeve !== "unknown" ? { long: "\u957F\u8896", short: "\u77ED\u8896" }[item.sleeve] : "";
  const cat = item.categoryLabel || "";
  return `${audience}${sleeve}${cat}` || "\u5176\u4ED6\u5546\u54C1";
}
function attrParts(item) {
  return {
    audience: item.audience || "any",
    sleeve: SLEEVE_KEYS.has(item.categoryKey) ? item.sleeve || "unknown" : "unknown"
  };
}
function countPlatforms(items) {
  return {
    taobao: items.filter((i) => i.platform === "taobao").length,
    jd: items.filter((i) => i.platform === "jd").length
  };
}
function choosePrimary(pool, analysis, { keepSeriesPool = false } = {}) {
  if (!pool.length) {
    return {
      mode: "empty",
      items: [],
      itemsForOffers: [],
      label: "",
      basisLabel: "",
      fairness: "none",
      detail: "\u6CA1\u6709\u627E\u5230\u5728\u552E\u7684\u76F8\u5173\u62A5\u4EF7\u3002",
      modelMissing: analysis.modelCodes.length > 0
    };
  }
  if (analysis.modelCodes.length) {
    const codes = analysis.modelCodes;
    const exact = pool.filter((it) => codes.some((code) => it.searchText.includes(code)));
    if (exact.length) {
      const counts2 = countPlatforms(exact);
      const label = `\u6B3E\u53F7 ${codes[0]}`;
      return {
        mode: "model",
        items: exact,
        label,
        basisLabel: `\u540C\u6B3E \xB7 ${label}`,
        fairness: "high",
        detail: counts2.taobao && counts2.jd ? `\u4E24\u8FB9\u90FD\u627E\u5230\u6B3E\u53F7 ${codes.join(" / ")} \u7684\u62A5\u4EF7\uFF0C\u76F4\u63A5\u6309\u540C\u6B3E\u6700\u4F4E\u4EF7\u5BF9\u6BD4\u3002` : `\u53EA\u5728\u4E00\u65B9\u627E\u5230\u6B3E\u53F7 ${codes.join(" / ")} \u7684\u62A5\u4EF7\uFF0C\u53E6\u4E00\u65B9\u6682\u672A\u89C1\u5230\u540C\u6B3E\u3002`
      };
    }
    return {
      mode: "model-missing",
      items: [],
      label: `\u6B3E\u53F7 ${codes[0]}`,
      basisLabel: `\u6307\u5B9A\u6B3E\u53F7 ${codes[0]}`,
      fairness: "none",
      detail: `\u6CA1\u6709\u627E\u5230\u6B3E\u53F7 ${codes.join(" / ")} \u7684\u5728\u552E\u62A5\u4EF7\uFF0C\u53EF\u4EE5\u53BB\u6389\u6B3E\u53F7\u540E\u6309\u54C1\u7C7B\u518D\u6BD4\u4E00\u6B21\u3002`,
      modelMissing: true
    };
  }
  const byCategory = /* @__PURE__ */ new Map();
  for (const item of pool) {
    if (!item.categoryKey) continue;
    if (!byCategory.has(item.categoryKey)) byCategory.set(item.categoryKey, []);
    byCategory.get(item.categoryKey).push(item);
  }
  let targetCategory = analysis.category?.key || null;
  let categoryItems = targetCategory ? pool.filter((it) => it.categoryKey === targetCategory) : [];
  let autoPickedCategory = false;
  if (!targetCategory && !keepSeriesPool) {
    const shared = [...byCategory.entries()].map(([key, items]) => ({ key, items, counts: countPlatforms(items) })).filter((entry) => entry.counts.taobao > 0 && entry.counts.jd > 0).sort((a, b) => b.items.length - a.items.length || a.items[0].price - b.items[0].price);
    if (shared.length) {
      targetCategory = shared[0].key;
      categoryItems = shared[0].items;
      autoPickedCategory = true;
    }
  }
  if (targetCategory && categoryItems.length) {
    const catDef = CATEGORY_MAP.get(targetCategory);
    const counts2 = countPlatforms(categoryItems);
    const isApparel = APPAREL_KEYS.has(targetCategory);
    const sleeveRelevant = SLEEVE_KEYS.has(targetCategory);
    const knownSleeve = categoryItems.filter((i) => i.sleeve !== "unknown").length;
    const includeSleeve = sleeveRelevant && knownSleeve / categoryItems.length >= 0.7;
    if (counts2.taobao > 0 && counts2.jd > 0 && isApparel) {
      const groups = /* @__PURE__ */ new Map();
      for (const item of categoryItems) {
        const parts = attrParts(item);
        const key = `${targetCategory}|${parts.audience}|${includeSleeve ? parts.sleeve : "all"}`;
        if (!groups.has(key)) groups.set(key, { key, audience: parts.audience, sleeve: includeSleeve ? parts.sleeve : "all", items: [] });
        groups.get(key).items.push(item);
      }
      const sharedGroups = [...groups.values()].map((group) => {
        const gc = countPlatforms(group.items);
        const specificity = (group.audience !== "any" ? 0.75 : 0) + (includeSleeve && group.sleeve !== "unknown" ? 0.35 : 0);
        return { ...group, counts: gc, score: group.items.length + specificity };
      }).filter((g) => g.counts.taobao > 0 && g.counts.jd > 0).sort((a, b) => b.score - a.score || b.items.length - a.items.length);
      if (sharedGroups.length) {
        const best = sharedGroups[0];
        const audienceLabel = { men: "\u7537\u6B3E", women: "\u5973\u6B3E", kids: "\u7AE5\u88C5", any: "" }[best.audience] || "";
        const sleeveLabel = includeSleeve && best.sleeve !== "unknown" ? { long: "\u957F\u8896", short: "\u77ED\u8896" }[best.sleeve] : "";
        const label = `${audienceLabel}${sleeveLabel}${catDef.label}`;
        const prefix = autoPickedCategory ? `\u672A\u6307\u5B9A\u54C1\u7C7B\uFF0C\u5148\u770B\u4F18\u60E0\u6700\u591A\u7684\u300C${catDef.label}\u300D\u3002` : "";
        return {
          mode: "subgroup",
          items: best.items,
          categoryKey: targetCategory,
          label,
          basisLabel: `\u540C\u7C7B\u540C\u5C5E\u6027 \xB7 ${label}`,
          fairness: audienceLabel && sleeveLabel ? "high" : "medium",
          detail: `${prefix}\u4E24\u8FB9\u6CA1\u6709\u5B8C\u5168\u540C\u6B3E\uFF0C\u6309\u300C${label}\u300D\u5404\u81EA\u6700\u4F4E\u4EF7\u5BF9\u6BD4\u3002`,
          subgroup: { audience: best.audience, sleeve: best.sleeve, categoryKey: targetCategory }
        };
      }
      return {
        mode: "category",
        items: categoryItems,
        categoryKey: targetCategory,
        label: catDef.label,
        basisLabel: `\u540C\u7C7B\u6700\u4F4E\u4EF7 \xB7 ${catDef.label}`,
        fairness: "medium",
        detail: `${autoPickedCategory ? `\u672A\u6307\u5B9A\u54C1\u7C7B\uFF0C\u5148\u770B\u4F18\u60E0\u6700\u591A\u7684\u300C${catDef.label}\u300D\u3002` : ""}\u4E24\u8FB9\u7684\u6B3E\u5F0F\u5C5E\u6027\u4E0D\u4E00\u81F4\uFF0C\u6309\u300C${catDef.label}\u300D\u5404\u81EA\u6700\u4F4E\u4EF7\u5BF9\u6BD4\u3002`
      };
    }
    return {
      mode: "category",
      items: categoryItems,
      categoryKey: targetCategory,
      label: catDef.label,
      basisLabel: `\u540C\u7C7B\u6700\u4F4E\u4EF7 \xB7 ${catDef.label}`,
      fairness: counts2.taobao && counts2.jd ? "medium" : "low",
      detail: counts2.taobao && counts2.jd ? `\u6309\u300C${catDef.label}\u300D\u540C\u7C7B\u6700\u4F4E\u4EF7\u5BF9\u6BD4\u3002` : `\u300C${catDef.label}\u300D\u53EA\u5728${counts2.taobao ? "\u6DD8\u5B9D / \u5929\u732B" : "\u4EAC\u4E1C"}\u627E\u5230\u62A5\u4EF7\u3002`
    };
  }
  const counts = countPlatforms(pool);
  return {
    mode: "related",
    items: pool,
    label: analysis.category?.label || "\u76F8\u5173\u5546\u54C1",
    basisLabel: analysis.category ? `\u76F8\u5173\u62A5\u4EF7 \xB7 ${analysis.category.label}` : "\u76F8\u5173\u5546\u54C1\u6700\u4F4E\u4EF7\uFF08\u53E3\u5F84\u8F83\u5BBD\uFF09",
    fairness: counts.taobao && counts.jd ? "low" : "low",
    detail: counts.taobao && counts.jd ? keepSeriesPool ? "\u672A\u6307\u5B9A\u5177\u4F53\u54C1\u7C7B\uFF0C\u6309\u547D\u4E2D\u7684\u540C\u54C1\u724C / \u540C\u7CFB\u5217\u62A5\u4EF7\u5404\u81EA\u6700\u4F4E\u4EF7\u5BF9\u6BD4\u3002" : "\u6CA1\u6709\u627E\u5230\u4E24\u8FB9\u90FD\u6709\u7684\u4E25\u683C\u540C\u7C7B\uFF0C\u5148\u6309\u76F8\u5173\u5546\u54C1\u7684\u6700\u4F4E\u4EF7\u4F5C\u53C2\u8003\u3002" : `\u53EA\u5728\u4E00\u65B9\u627E\u5230\u76F8\u5173\u62A5\u4EF7\u3002`
  };
}
function needFallback(items, analysis) {
  if (items.length < 4) return true;
  const counts = countPlatforms(items);
  if (!counts.taobao || !counts.jd) return true;
  if (analysis.category) {
    const catCounts = countPlatforms(items.filter((it) => it.categoryKey === analysis.category.key));
    if (!catCounts.taobao || !catCounts.jd) return true;
  }
  return false;
}
function serializeOffer(item, { isBest = false, inPrimary = true, excludedReason = null } = {}) {
  return {
    id: item.id,
    platform: item.platform,
    platformLabel: item.platformLabel,
    mall: item.mall,
    title: item.title,
    price: round2(item.price),
    priceText: item.priceText,
    priceNote: item.priceNote || "",
    time: item.time,
    tags: item.tags || [],
    img: item.img || "",
    link: item.link || "",
    categoryLabel: item.categoryLabel,
    attrSummary: attrLabel(item),
    shopRating: shopRatingOf(item),
    shopReviews: shopReviewsOf(item),
    isBest,
    inPrimary,
    excludedReason
  };
}
function buildComparison(analysis, rawItems, meta = {}) {
  const baseItems = prepareItems(rawItems, analysis.brand);
  let workingBase = baseItems;
  let qualifiersApplied = false;
  let qualifierNote = null;
  if (analysis.qualifiers.length) {
    const qParts = analysis.qualifiers.map((q) => compact(q));
    const qualified = baseItems.filter((it) => qParts.every((part) => matchesQualifierPart(it, part)));
    const qc = countPlatforms(qualified);
    if (qualified.length >= 2 && qc.taobao > 0 && qc.jd > 0) {
      workingBase = qualified;
      qualifiersApplied = true;
    } else if (qualified.length > 0) {
      workingBase = qualified;
      qualifiersApplied = true;
      qualifierNote = `\u300C${analysis.qualifiers.join(" ")}\u300D\u53EA\u5728\u4E00\u65B9\u547D\u4E2D\uFF0C\u53E3\u5F84\u5DF2\u5C3D\u91CF\u6536\u7D27\u3002`;
    } else {
      qualifierNote = baseItems.length ? `\u300C${analysis.qualifiers.join(" ")}\u300D\u5728\u4E24\u8FB9\u90FD\u6CA1\u6709\u547D\u4E2D\uFF0C\u5DF2\u653E\u5BBD\u4E3A\u66F4\u5BBD\u53E3\u5F84\u3002` : `\u300C${analysis.qualifiers.join(" ")}\u300D\u5728\u4E24\u8FB9\u90FD\u6CA1\u6709\u547D\u4E2D\uFF0C\u5EFA\u8BAE\u6362\u4E2A\u66F4\u77ED\u6216\u66F4\u901A\u7528\u7684\u5173\u952E\u8BCD\u3002`;
    }
  }
  let categoryPool = analysis.category ? workingBase.filter((it) => it.categoryKey === analysis.category.key) : workingBase;
  let attrsApplied = { audience: false, sleeve: false };
  if (categoryPool.length) {
    if (analysis.explicitAudience) {
      const filtered = categoryPool.filter((it) => it.audience === analysis.explicitAudience);
      if (filtered.length) {
        categoryPool = filtered;
        attrsApplied.audience = true;
      }
    }
    if (analysis.explicitSleeve && (!analysis.category || SLEEVE_KEYS.has(analysis.category.key))) {
      const filtered = categoryPool.filter((it) => it.sleeve === analysis.explicitSleeve);
      if (filtered.length) {
        categoryPool = filtered;
        attrsApplied.sleeve = true;
      }
    }
  }
  const hasCjkQualifier = analysis.qualifiers.some((q) => /[\u4e00-\u9fff]{2,}/.test(compact(q)) && !MODEL_TOKEN_RE.test(compact(q)));
  const keepSeriesPool = !analysis.category && qualifiersApplied && hasCjkQualifier;
  const primary = choosePrimary(categoryPool, analysis, { keepSeriesPool });
  const effectiveDetail = primary.mode !== "empty" && qualifierNote ? `${qualifierNote}${primary.detail}` : primary.detail;
  const matchedItems = primary.items || [];
  const matchedKeys = new Set(matchedItems.map((it) => it.dedupeKey));
  const perPlatform = {};
  for (const key of ["taobao", "jd"]) {
    const items = matchedItems.filter((it) => it.platform === key).sort((a, b) => a.price - b.price);
    const low = items.length ? round2(items[0].price) : null;
    perPlatform[key] = {
      key,
      label: PLATFORM_LABELS[key].full,
      short: PLATFORM_LABELS[key].short,
      low,
      count: items.length,
      matched: items.length > 0,
      offers: items.slice(0, MATCHED_LIMIT).map((item, index) => serializeOffer(item, { isBest: index === 0, inPrimary: true }))
    };
  }
  let otherAll = baseItems.filter((it) => !matchedKeys.has(it.dedupeKey));
  if (primary.mode === "model" && matchedItems.length) {
    const catKeys = new Set(matchedItems.map((it) => it.categoryKey).filter(Boolean));
    if (catKeys.size) otherAll = otherAll.filter((it) => catKeys.has(it.categoryKey));
  }
  const qualifierParts = analysis.qualifiers.map((q) => compact(q));
  const otherReason = (item) => {
    if (qualifiersApplied && qualifierParts.length && !qualifierParts.every((part) => matchesQualifierPart(item, part))) {
      const strictModel = qualifierParts.some((part) => MODEL_TOKEN_RE.test(part));
      return strictModel ? `\u578B\u53F7\u4E0E\u300C${analysis.qualifiers.join(" ")}\u300D\u4E0D\u5B8C\u5168\u4E00\u81F4` : `\u672A\u542B\u300C${analysis.qualifiers.join(" ")}\u300D`;
    }
    const label = attrLabel(item);
    return label !== primary.label ? label : "\u4E0D\u540C\u5C5E\u6027";
  };
  for (const key of ["taobao", "jd"]) {
    const list = otherAll.filter((it) => it.platform === key).sort((a, b) => a.price - b.price);
    perPlatform[key].otherCount = list.length;
    perPlatform[key].otherOffers = list.slice(0, OTHER_LIMIT).map((item) => serializeOffer(item, {
      inPrimary: false,
      excludedReason: otherReason(item)
    }));
    const lower = list.find((it) => perPlatform[key].low === null || it.price < perPlatform[key].low - 5e-3);
    perPlatform[key].referenceLow = lower ? { price: round2(lower.price), title: lower.title, attrSummary: attrLabel(lower), mall: lower.mall } : null;
  }
  const taobao = perPlatform.taobao;
  const jd = perPlatform.jd;
  let verdict;
  if (taobao.matched && jd.matched) {
    const diffRaw = Math.abs(taobao.low - jd.low);
    const diff = round2(diffRaw);
    if (diffRaw < 5e-3) {
      verdict = {
        kind: "tie",
        cheaper: null,
        cheaperLabel: null,
        expensiveLabel: null,
        lowPrice: taobao.low,
        highPrice: jd.low,
        diff: 0,
        savePct: 0,
        mode: primary.mode,
        basisLabel: primary.basisLabel,
        basisShort: primary.label,
        basisDetail: effectiveDetail,
        fairness: primary.fairness,
        headline: "\u4E24\u8FB9\u540C\u4EF7",
        subline: "\u4E24\u8FB9\u6700\u4F4E\u4EF7\u4E00\u6837"
      };
    } else {
      const cheaper = taobao.low < jd.low ? "taobao" : "jd";
      const expensive = cheaper === "taobao" ? "jd" : "taobao";
      const low = perPlatform[cheaper].low;
      const high = perPlatform[expensive].low;
      verdict = {
        kind: "winner",
        cheaper,
        cheaperLabel: PLATFORM_LABELS[cheaper].full,
        expensiveLabel: PLATFORM_LABELS[expensive].full,
        lowPrice: low,
        highPrice: high,
        diff,
        savePct: high > 0 ? round1(diffRaw / high * 100) : 0,
        mode: primary.mode,
        basisLabel: primary.basisLabel,
        basisShort: primary.label,
        basisDetail: effectiveDetail,
        fairness: primary.fairness,
        headline: `${PLATFORM_LABELS[cheaper].short}\u66F4\u4F4E`,
        subline: `\u6BD4${PLATFORM_LABELS[expensive].short}\u4F4E \xA5${diff.toFixed(2)}`
      };
    }
  } else if (taobao.matched || jd.matched) {
    const available = taobao.matched ? "taobao" : "jd";
    const missing = available === "taobao" ? "jd" : "taobao";
    verdict = {
      kind: "single",
      cheaper: null,
      cheaperLabel: null,
      expensiveLabel: null,
      available,
      missing,
      lowPrice: perPlatform[available].low,
      highPrice: null,
      diff: null,
      savePct: null,
      mode: primary.mode,
      basisLabel: primary.basisLabel,
      basisShort: primary.label,
      basisDetail: effectiveDetail,
      fairness: primary.fairness,
      headline: `${PLATFORM_LABELS[available].short}\u6709\u8D27`,
      subline: `\u53EA\u627E\u5230${PLATFORM_LABELS[available].full}\u7684\u62A5\u4EF7\uFF0C${PLATFORM_LABELS[missing].short}\u6682\u65E0\u53EF\u6BD4\u5546\u54C1`
    };
  } else {
    const noneHref = { taobao: meta.links?.taobao, jd: meta.links?.jd };
    verdict = {
      kind: "none",
      cheaper: null,
      cheaperLabel: null,
      expensiveLabel: null,
      lowPrice: null,
      highPrice: null,
      diff: null,
      savePct: null,
      mode: primary.mode,
      basisLabel: primary.basisLabel,
      basisShort: primary.label,
      basisDetail: effectiveDetail,
      fairness: "none",
      headline: primary.modelMissing ? "\u6CA1\u627E\u5230\u8FD9\u4E2A\u6B3E\u53F7" : "\u6682\u65E0\u53EF\u6BD4\u62A5\u4EF7",
      subline: primary.modelMissing ? `\u516C\u5F00\u4F18\u60E0\u91CC\u6682\u65F6\u6CA1\u6709\u6B3E\u53F7 ${(analysis.modelCodes || []).join(" / ")}\uFF0C\u8BD5\u8BD5\u53BB\u6389\u6B3E\u53F7\u6309\u54C1\u7C7B\u641C` : "\u4E24\u8FB9\u90FD\u6CA1\u6709\u7FFB\u5230\u5728\u552E\u7684\u76F8\u5173\u4F18\u60E0\uFF0C\u6362\u4E2A\u66F4\u77ED\u7684\u5173\u952E\u8BCD\u8BD5\u8BD5",
      noneHref
    };
  }
  const outsideLows = [];
  if (verdict.kind === "winner" || verdict.kind === "tie") {
    for (const key of ["taobao", "jd"]) {
      const low = perPlatform[key].low;
      if (low === null) continue;
      const cheaperOthers = otherAll.filter((it) => it.platform === key && it.price < low - 5e-3).sort((a, b) => a.price - b.price);
      if (!cheaperOthers.length) continue;
      const picked = [];
      const seen = /* @__PURE__ */ new Set();
      const add = (item) => {
        if (!item) return;
        const tag = `${item.categoryKey}|${attrLabel(item)}`;
        if (seen.has(tag)) return;
        seen.add(tag);
        picked.push(item);
      };
      add(cheaperOthers[0]);
      if (primary.categoryKey && picked[0] && picked[0].categoryKey !== primary.categoryKey) {
        add(cheaperOthers.find((it) => it.categoryKey === primary.categoryKey));
      }
      for (const item of picked.slice(0, 2)) {
        outsideLows.push({
          platform: key,
          platformLabel: PLATFORM_LABELS[key].full,
          price: round2(item.price),
          title: item.title,
          attrSummary: attrLabel(item),
          mall: item.mall
        });
      }
    }
  }
  const notes = [];
  const nonNewExcluded = (rawItems || []).filter((raw) => raw && !raw.ended && isNonNewItem(raw)).length;
  if (nonNewExcluded > 0) notes.push(`\u5DF2\u6392\u9664 ${nonNewExcluded} \u6761\u4E8C\u624B/\u62C6\u5C01/\u7FFB\u65B0/\u5C55\u793A\u673A\u7B49\u975E\u5168\u65B0\u62A5\u4EF7\uFF0C\u53EA\u6BD4\u8F83\u5168\u65B0\u5728\u552E\u5546\u54C1\u3002`);
  const lowRatedExcluded = (rawItems || []).filter((raw) => raw && !raw.ended && !isNonNewItem(raw) && isLowRatedShop(raw)).length;
  if (lowRatedExcluded > 0) notes.push(`\u5DF2\u6392\u9664 ${lowRatedExcluded} \u6761\u5E97\u94FA\u8BC4\u5206\u4F4E\u4E8E 4.5 \u7684\u62A5\u4EF7\u3002`);
  const lowReviewExcluded = (rawItems || []).filter((raw) => raw && !raw.ended && !isNonNewItem(raw) && !isLowRatedShop(raw) && isLowReviewShop(raw)).length;
  if (lowReviewExcluded > 0) notes.push(`\u5DF2\u6392\u9664 ${lowReviewExcluded} \u6761\u8BC4\u4EF7\u6570\u5C11\u4E8E ${MIN_SHOP_REVIEWS} \u7684\u5E97\u94FA\u62A5\u4EF7\u3002`);
  if (qualifierNote && primary.mode === "empty") notes.push(qualifierNote);
  if (primary.mode === "model" && verdict.kind === "single") {
    notes.push(`${PLATFORM_LABELS[verdict.missing].full}\u6682\u672A\u89C1\u5230\u8BE5\u6B3E\u53F7\uFF0C\u5EFA\u8BAE\u76F4\u63A5\u8DF3\u8F6C\u5E73\u53F0\u786E\u8BA4\u3002`);
  }
  if (primary.mode === "model-missing") {
    const filtered = baseItems.slice(0, 3).map((it) => it.title);
    if (filtered.length) notes.push(`\u53EF\u53C2\u8003\u53BB\u6389\u6B3E\u53F7\u540E\u7684\u641C\u7D22\u8BCD\uFF1A${[analysis.brand?.name, analysis.category?.keyword].filter(Boolean).join(" ") || analysis.raw}`);
  }
  if (attrsApplied.audience || attrsApplied.sleeve) {
    notes.push(`\u5DF2\u6309\u4F60\u6307\u5B9A\u7684\u300C${[analysis.explicitAudience === "men" ? "\u7537\u6B3E" : analysis.explicitAudience === "women" ? "\u5973\u6B3E" : analysis.explicitAudience === "kids" ? "\u7AE5\u88C5" : "", analysis.explicitSleeve === "long" ? "\u957F\u8896" : analysis.explicitSleeve === "short" ? "\u77ED\u8896" : ""].filter(Boolean).join(" ")}\u300D\u7B5B\u9009\u3002`);
  }
  if (primary.mode === "subgroup" && primary.fairness !== "high") {
    notes.push("\u90E8\u5206\u62A5\u4EF7\u672A\u6807\u6CE8\u6027\u522B\u6216\u8896\u957F\uFF0C\u5DF2\u6309\u53EF\u786E\u8BA4\u7684\u5C5E\u6027\u5F52\u7EC4\u3002");
  }
  const hasAnchor = Boolean(analysis.brand || analysis.category);
  const suggestions = unique([
    analysis.brand?.name,
    analysis.category?.keyword,
    analysis.brand && analysis.category ? `${analysis.brand.name} ${analysis.category.keyword}` : null,
    ...hasAnchor ? analysis.qualifiers : [],
    ...analysis.qualifiers.length && analysis.brand ? [`${analysis.brand.name} ${analysis.category?.keyword || ""}`.trim()] : []
  ]).filter((s) => compact(s) !== compact(analysis.raw)).slice(0, 4);
  return {
    ok: true,
    query: analysis.raw,
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString(),
    source: {
      name: SOURCE.name,
      short: SOURCE.short,
      url: SOURCE.url,
      note: "\u805A\u5408\u516C\u5F00\u4F18\u60E0\u62A5\u4EF7\uFF0C\u4EF7\u683C\u4E0E\u5E93\u5B58\u4EE5\u6DD8\u5B9D / \u5929\u732B\u3001\u4EAC\u4E1C\u7ED3\u7B97\u9875\u4E3A\u51C6\u3002",
      ...meta
    },
    analysis: {
      brand: analysis.brand ? analysis.brand.name : null,
      category: analysis.category,
      qualifiers: analysis.qualifiers,
      qualifiersApplied,
      modelCodes: analysis.modelCodes,
      explicitAudience: analysis.explicitAudience,
      explicitSleeve: analysis.explicitSleeve
    },
    verdict,
    platforms: perPlatform,
    outsideLows,
    notes: unique(notes),
    links: meta.links,
    suggestions,
    activeScanned: baseItems.length,
    poolCount: matchedItems.length
  };
}
async function compareProducts(rawQuery, { refresh = false } = {}) {
  const startedAt = Date.now();
  const analysis = analyzeQuery(rawQuery);
  if (!analysis.raw) throw new DealsSourceError("\u8BF7\u8F93\u5165\u5546\u54C1\u540D\u79F0", 400);
  if (analysis.raw.length > 60) throw new DealsSourceError("\u5546\u54C1\u540D\u79F0\u8BF7\u63A7\u5236\u5728 60 \u4E2A\u5B57\u4EE5\u5185", 400);
  const queriesUsed = [];
  const rawAll = [];
  let pagesScanned = 0;
  let totalParsed = 0;
  let partial = false;
  let initialError = null;
  try {
    const initial = await fetchDeals(analysis.raw, { refresh });
    rawAll.push(...initial.items);
    queriesUsed.push(analysis.raw);
    pagesScanned += initial.pagesScanned;
    totalParsed += initial.items.length;
    partial ||= initial.partial;
  } catch (error) {
    initialError = error;
  }
  let prepared = prepareItems(rawAll, analysis.brand);
  if (!queriesUsed.length || needFallback(prepared, analysis)) {
    const fallbacks = unique([
      analysis.brand?.name,
      analysis.category?.keyword
    ]).filter((q) => norm(q) !== analysis.normalized && compact(q) !== compact(analysis.raw));
    for (const fallback of fallbacks.slice(0, 2)) {
      if (pagesScanned >= MAX_PAGES_TOTAL * 2) break;
      try {
        const deals = await fetchDeals(fallback, { refresh });
        rawAll.push(...deals.items);
        queriesUsed.push(fallback);
        pagesScanned += deals.pagesScanned;
        totalParsed += deals.items.length;
        partial ||= deals.partial;
        prepared = prepareItems(rawAll, analysis.brand);
        if (!needFallback(prepared, analysis)) break;
      } catch {
      }
    }
  }
  if (!queriesUsed.length) {
    throw initialError || new DealsSourceError("\u6570\u636E\u6E90\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5");
  }
  const links = {
    taobao: `https://s.taobao.com/search?q=${encodeURIComponent(analysis.raw)}`,
    jd: `https://search.jd.com/Search?keyword=${encodeURIComponent(analysis.raw)}&enc=utf-8`
  };
  const result = buildComparison(analysis, rawAll, {
    queriesUsed,
    pagesScanned,
    totalParsed,
    partial,
    fallbackUsed: queriesUsed.length > 1,
    links
  });
  result.elapsedMs = Date.now() - startedAt;
  if (initialError && queriesUsed.length) {
    result.notes.unshift("\u5B8C\u6574\u5173\u952E\u8BCD\u6CA1\u6709\u53D6\u5230\u6570\u636E\uFF0C\u5DF2\u81EA\u52A8\u7528\u66F4\u77ED\u7684\u5173\u952E\u8BCD\u53D6\u6570\u3002");
  }
  return result;
}
var FILTER_SHOP_DEFS = {
  flagship: { label: "\u65D7\u8230\u5E97/\u5B98\u65B9\u5E97", test: (item) => /旗舰店|官方店|官方旗舰/.test(String(item.mall || "")) },
  self: { label: "\u81EA\u8425/\u8D85\u5E02", test: (item) => /自营|京东超市|天猫超市/.test(String(item.mall || "")) },
  subsidy: { label: "\u767E\u4EBF\u8865\u8D34/\u8865\u8D34", test: (item) => /百亿补贴|国家补贴|政府补贴/.test(`${item.mall || ""} ${item.title || ""}`) }
};
function priceLimitOf(value) {
  if (value === "" || value === null || value === void 0) return "";
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return "";
  return Math.round(n * 100) / 100;
}
function normalizeFilters(raw) {
  const shops = Array.isArray(raw?.shops) ? [...new Set(raw.shops.filter((key) => Object.prototype.hasOwnProperty.call(FILTER_SHOP_DEFS, key)))] : [];
  return {
    shops,
    minPrice: priceLimitOf(raw?.minPrice),
    maxPrice: priceLimitOf(raw?.maxPrice)
  };
}
function describeFilters(raw) {
  const filters = normalizeFilters(raw);
  const parts = [];
  if (filters.shops.length) parts.push(filters.shops.map((key) => FILTER_SHOP_DEFS[key].label).join("\u3001"));
  if (filters.minPrice !== "") parts.push(`\xA5${filters.minPrice} \u4EE5\u4E0A`);
  if (filters.maxPrice !== "") parts.push(`\xA5${filters.maxPrice} \u4EE5\u4E0B`);
  return parts.join(" \xB7 ");
}
function filterRawItems(rawItems, rawFilters) {
  const filters = normalizeFilters(rawFilters);
  const active = filters.shops.length > 0 || filters.minPrice !== "" || filters.maxPrice !== "";
  const total = Array.isArray(rawItems) ? rawItems.length : 0;
  if (!active) {
    return { items: rawItems || [], total, kept: total, excluded: 0, active: false, desc: "", filters };
  }
  const items = (rawItems || []).filter((item) => {
    if (!item) return false;
    if (filters.shops.length) {
      const hitShop = filters.shops.some((key) => FILTER_SHOP_DEFS[key]?.test(item));
      if (!hitShop) return false;
    }
    const price = Number(item.price);
    if (!Number.isFinite(price)) return false;
    if (filters.minPrice !== "" && price < filters.minPrice) return false;
    if (filters.maxPrice !== "" && price > filters.maxPrice) return false;
    return true;
  });
  return {
    items,
    total,
    kept: items.length,
    excluded: total - items.length,
    active: true,
    desc: describeFilters(filters),
    filters
  };
}
var __test__ = { choosePrimary, countPlatforms, PLATFORM_LABELS };
export {
  __test__,
  analyzeQuery,
  attrLabel,
  buildComparison,
  compareProducts,
  describeFilters,
  detectItemCategory,
  filterRawItems,
  normalizeFilters,
  prepareItems
};
