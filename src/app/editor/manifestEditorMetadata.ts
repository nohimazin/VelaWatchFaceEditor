// 编辑器展示与控件配置，不属于 manifest.xml 格式规范。
export const MANIFEST_EDITOR_METADATA = {
  "visualResourceTypes": [
    "Image",
    "ImageArray",
    "Sprite",
    "DataItemText",
    "DataItemImageNumber",
    "DataItemImageValues",
    "DataItemPointer",
    "DataItemArcProgressBar",
    "DataItemLineProgressBar",
    "Slot",
    "Widget"
  ],
  "rootFields": [
    {
      "key": "id",
      "label": "表盘 ID",
      "labelKey": "editor.field.watchfaceId",
      "control": "text",
      "help": "必须为 9 位或 12 位数字",
      "helpKey": "editor.help.watchfaceId",
      "action": "generateWatchfaceId"
    },
    {
      "key": "name",
      "label": "表盘名称",
      "labelKey": "editor.field.watchfaceName",
      "control": "textOrReference"
    },
    {
      "key": "width",
      "label": "画布宽度",
      "labelKey": "editor.field.canvasWidth",
      "control": "number",
      "readOnly": true
    },
    {
      "key": "height",
      "label": "画布高度",
      "labelKey": "editor.field.canvasHeight",
      "control": "number",
      "readOnly": true
    },
    {
      "key": "SKU",
      "label": "SKU 模式",
      "labelKey": "editor.field.skuMode",
      "control": "boolean",
      "hidden": true
    },
    {
      "key": "compressMethod",
      "label": "全局压缩方式",
      "labelKey": "editor.field.globalCompressionMethod",
      "control": "select"
    },
    {
      "key": "advanced",
      "label": "高级表盘",
      "labelKey": "editor.field.advancedWatchface",
      "control": "boolean",
      "hidden": true
    },
    {
      "key": "interactive",
      "label": "交互表盘",
      "labelKey": "editor.field.interactiveWatchface",
      "control": "boolean",
      "hidden": true
    },
    {
      "key": "powerConsumptionLevel",
      "label": "功耗等级",
      "labelKey": "editor.field.powerConsumptionLevel",
      "control": "select"
    },
    {
      "key": "support_literal",
      "label": "支持字面量",
      "labelKey": "editor.field.supportLiteral",
      "control": "boolean",
      "hidden": true
    },
    {
      "key": "editable",
      "label": "允许设备端编辑",
      "labelKey": "editor.field.allowDeviceEdit",
      "control": "boolean"
    },
    {
      "key": "recolorTable",
      "label": "动态颜色表",
      "labelKey": "editor.field.recolorTable",
      "control": "text"
    },
    {
      "key": "colorGroupTable",
      "label": "颜色组表",
      "labelKey": "editor.field.colorGroupTable",
      "control": "text"
    }
  ],
  "themeFields": [
    {
      "key": "type",
      "label": "主题类型",
      "labelKey": "editor.field.themeType",
      "control": "select"
    },
    {
      "key": "name",
      "label": "主题名称",
      "labelKey": "editor.field.themeName",
      "control": "text"
    },
    {
      "key": "bgColor",
      "label": "背景颜色",
      "labelKey": "editor.field.backgroundColor",
      "control": "color"
    },
    {
      "key": "preview",
      "label": "预览图片",
      "labelKey": "editor.field.previewImage",
      "control": "reference"
    },
    {
      "key": "isPhotoAlbumWatchface",
      "label": "照片相册表盘",
      "labelKey": "editor.field.photoAlbumWatchface",
      "control": "boolean",
      "help": "开启后标定为相册表盘，支持由官方小米运动健康 App 选取用户相册照片注入。",
      "helpKey": "editor.help.photoAlbum",
    },
    {
      "key": "recolorTable",
      "label": "动态颜色表",
      "labelKey": "editor.field.recolorTable",
      "control": "text",
      "hidden": true
    },
    {
      "key": "colorGroupTable",
      "label": "颜色组表",
      "labelKey": "editor.field.colorGroupTable",
      "control": "text",
      "hidden": true
    },
    {
      "key": "bg",
      "label": "背景图片",
      "labelKey": "editor.field.backgroundImage",
      "control": "reference"
    },
    {
      "key": "fg",
      "label": "前景图片",
      "labelKey": "editor.field.foregroundImage",
      "control": "reference"
    }
  ],
  "layoutFields": [
    {
      "key": "ref",
      "label": "资源",
      "labelKey": "editor.field.resource",
      "control": "reference"
    },
    {
      "key": "x",
      "label": "X 坐标",
      "labelKey": "editor.field.xCoordinate",
      "control": "number"
    },
    {
      "key": "y",
      "label": "Y 坐标",
      "labelKey": "editor.field.yCoordinate",
      "control": "number"
    }
  ],
  "resources": [
    {
      "type": "Image",
      "label": "图片",
      "labelKey": "resource.typeImage",
      "group": "base",
      "groupKey": "resource.groupBase",
      "description": "单张 PNG 图片资源",
      "descriptionKey": "editor.description.image",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "src",
          "label": "资源路径",
          "labelKey": "editor.field.resourcePath",
          "control": "asset"
        },
        {
          "key": "compressMethod",
          "label": "压缩方式",
          "labelKey": "editor.field.compressionMethod",
          "control": "select"
        },
        {
          "key": "format",
          "label": "像素格式",
          "labelKey": "editor.field.pixelFormat",
          "control": "select"
        },
        {
          "key": "recolorEnable",
          "label": "允许换色",
          "labelKey": "editor.field.allowRecolor",
          "control": "boolean"
        },
        {
          "key": "colorGroup",
          "label": "颜色组",
          "labelKey": "editor.field.colorGroup",
          "control": "colorGroup"
        }
      ]
    },
    {
      "type": "ImageArray",
      "label": "图片序列",
      "labelKey": "resource.typeImageArray",
      "group": "base",
      "groupKey": "resource.groupBase",
      "description": "同尺寸图片组成的帧序列",
      "descriptionKey": "editor.description.imageArray",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "compressMethod",
          "label": "压缩方式",
          "labelKey": "editor.field.compressionMethod",
          "control": "select"
        },
        {
          "key": "format",
          "label": "像素格式",
          "labelKey": "editor.field.pixelFormat",
          "control": "select"
        },
        {
          "key": "recolorEnable",
          "label": "允许换色",
          "labelKey": "editor.field.allowRecolor",
          "control": "boolean"
        },
        {
          "key": "colorGroup",
          "label": "颜色组",
          "labelKey": "editor.field.colorGroup",
          "control": "colorGroup"
        }
      ],
      "child": {
        "tag": "Image",
        "fields": [
          {
            "key": "src",
            "label": "资源路径",
            "labelKey": "editor.field.resourcePath",
            "control": "asset"
          }
        ]
      }
    },
    {
      "type": "Sprite",
      "label": "帧动画",
      "labelKey": "resource.typeAnimation",
      "group": "base",
      "groupKey": "resource.groupBase",
      "description": "按间隔播放 ImageArray",
      "descriptionKey": "editor.description.sprite",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "ref",
          "label": "图片序列",
          "labelKey": "editor.field.imageSequence",
          "control": "reference"
        },
        {
          "key": "repeatCount",
          "label": "重复次数",
          "labelKey": "editor.field.repeatCount",
          "control": "number"
        },
        {
          "key": "interval",
          "label": "帧间隔（ms）",
          "labelKey": "editor.field.frameInterval",
          "control": "number"
        }
      ]
    },
    {
      "type": "File",
      "label": "附加文件",
      "labelKey": "resource.typeFile",
      "group": "base",
      "groupKey": "resource.groupBase",
      "description": "安装时释放的脚本或数据文件",
      "descriptionKey": "editor.description.file",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "filename",
          "label": "资源路径",
          "labelKey": "editor.field.resourcePath",
          "control": "asset"
        }
      ]
    },
    {
      "type": "Translation",
      "label": "多语言文本",
      "labelKey": "resource.typeTranslation",
      "group": "base",
      "groupKey": "resource.groupBase",
      "description": "组件名称或系统文本的本地化字符串",
      "descriptionKey": "editor.description.translation",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        }
      ],
      "child": {
        "tag": "Item",
        "fields": [
          {
            "key": "language",
            "label": "语言",
            "labelKey": "editor.field.language",
            "control": "select"
          },
          {
            "key": "str",
            "label": "文本",
            "labelKey": "editor.field.text",
            "control": "text"
          }
        ]
      }
    },
    {
      "type": "DataItemText",
      "label": "系统文本",
      "labelKey": "resource.typeSystemText",
      "group": "data",
      "groupKey": "resource.groupData",
      "description": "使用设备系统字体显示指标",
      "descriptionKey": "editor.description.dataItemText",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "align",
          "label": "对齐",
          "labelKey": "editor.field.align",
          "control": "select",
          "help": "默认 left。 · 决定 Layout 坐标所指的锚点",
          "helpKey": "editor.help.align",
          "section": "common"
        },
        {
          "key": "parameter",
          "label": "刷新周期",
          "labelKey": "editor.field.refreshInterval",
          "control": "number",
          "step": 10,
          "help": "单位毫秒，默认 1000。",
          "helpKey": "editor.help.refreshInterval",
          "section": "common"
        },
        {
          "key": "rotation",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number",
          "step": 1,
          "section": "common"
        },
        {
          "key": "w",
          "label": "宽度",
          "labelKey": "editor.field.width",
          "control": "number",
          "section": "normal"
        },
        {
          "key": "h",
          "label": "高度",
          "labelKey": "editor.field.height",
          "control": "number",
          "section": "normal"
        },
        {
          "key": "fontId",
          "label": "字体",
          "labelKey": "editor.field.font",
          "control": "select"
        },
        {
          "key": "fontSize",
          "label": "字号",
          "labelKey": "editor.field.fontSize",
          "control": "number"
        },
        {
          "key": "fontWeight",
          "label": "字重",
          "labelKey": "editor.field.fontWeight",
          "control": "select"
        },
        {
          "key": "color",
          "label": "文字颜色",
          "labelKey": "editor.field.textColor",
          "control": "color"
        },
        {
          "key": "opacity",
          "label": "不透明度",
          "labelKey": "editor.field.opacity",
          "control": "number"
        },
        {
          "key": "letterSpace",
          "label": "字间距",
          "labelKey": "editor.field.letterSpacing",
          "control": "number"
        },
        {
          "key": "lineSpace",
          "label": "行间距",
          "labelKey": "editor.field.lineSpacing",
          "control": "number",
          "section": "normal"
        },
        {
          "key": "longMode",
          "label": "溢出处理",
          "labelKey": "editor.field.overflowMode",
          "control": "select",
          "section": "normal"
        },
        {
          "key": "style",
          "label": "布局方式",
          "labelKey": "editor.field.layoutMode",
          "control": "select"
        },
        {
          "key": "string",
          "label": "格式文本",
          "labelKey": "editor.field.formatText",
          "control": "textOrReference"
        },
        {
          "key": "radius",
          "label": "圆弧半径",
          "labelKey": "editor.field.arcRadius",
          "control": "number",
          "section": "arc"
        },
        {
          "key": "verticalAlign",
          "label": "垂直对齐",
          "labelKey": "editor.field.verticalAlign",
          "control": "select",
          "section": "arc"
        },
        {
          "key": "startAngle",
          "label": "起始角度",
          "labelKey": "editor.field.startAngle",
          "control": "number",
          "section": "arc"
        },
        {
          "key": "span",
          "label": "圆弧跨度",
          "labelKey": "editor.field.arcSpan",
          "control": "number",
          "section": "arc"
        }
      ],
      "child": {
        "tag": "Content",
        "fields": [
          {
            "key": "source",
            "label": "数据源",
            "labelKey": "editor.field.dataSource",
            "control": "dataSource"
          }
        ]
      }
    },
    {
      "type": "DataItemImageNumber",
      "label": "数字图片",
      "labelKey": "resource.typeDigitImage",
      "group": "data",
      "groupKey": "resource.groupData",
      "description": "使用数字图片序列显示数值",
      "descriptionKey": "editor.description.dataItemImageNumber",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "source",
          "label": "数据源",
          "labelKey": "editor.field.dataSource",
          "control": "dataSource",
          "section": "common"
        },
        {
          "key": "align",
          "label": "对齐",
          "labelKey": "editor.field.align",
          "control": "select",
          "help": "默认 left。 · 决定 Layout 坐标所指的锚点",
          "helpKey": "editor.help.align",
          "section": "common"
        },
        {
          "key": "renderRule",
          "label": "显示规则",
          "labelKey": "editor.field.renderRule",
          "control": "select",
          "help": "默认 alwaysShow。",
          "helpKey": "editor.help.renderRule",
          "section": "common"
        },
        {
          "key": "parameter",
          "label": "刷新周期",
          "labelKey": "editor.field.refreshInterval",
          "control": "number",
          "step": 10,
          "help": "单位毫秒，默认 1000。",
          "helpKey": "editor.help.refreshInterval",
          "section": "common"
        },
        {
          "key": "rotation",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number",
          "step": 1,
          "section": "common"
        },
        {
          "key": "supportRecolor",
          "label": "跟随换色",
          "labelKey": "editor.field.supportRecolor",
          "control": "boolean",
          "section": "common",
          "help": "仅在根节点配置「动态颜色表」且引用素材开启「允许换色」时有效。",
          "helpKey": "editor.help.supportRecolor",
        },
        {
          "key": "ref",
          "label": "图片序列",
          "labelKey": "editor.field.imageSequence",
          "control": "reference"
        },
        {
          "key": "totalDigits",
          "label": "总字符数",
          "labelKey": "editor.field.totalDigits",
          "control": "number"
        },
        {
          "key": "decimalDigits",
          "label": "小数位",
          "labelKey": "editor.field.decimalPlaces",
          "control": "number"
        },
        {
          "key": "leadingZero",
          "label": "前导零",
          "labelKey": "editor.field.leadingZero",
          "control": "boolean"
        },
        {
          "key": "trailingZero",
          "label": "末尾补零",
          "labelKey": "editor.field.trailingZero",
          "control": "boolean"
        },
        {
          "key": "decimalOffsetX",
          "label": "小数点偏移",
          "labelKey": "editor.field.decimalOffset",
          "control": "number"
        },
        {
          "key": "space",
          "label": "字符间距",
          "labelKey": "editor.field.characterSpacing",
          "control": "number"
        },
        {
          "key": "unitIcon",
          "label": "单位图片",
          "labelKey": "editor.field.unitImage",
          "control": "reference"
        }
      ]
    },
    {
      "type": "DataItemImageValues",
      "label": "区间图片",
      "labelKey": "resource.typeRangeImage",
      "group": "data",
      "groupKey": "resource.groupData",
      "description": "根据指标区间切换图片",
      "descriptionKey": "editor.description.dataItemImageValues",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "source",
          "label": "数据源",
          "labelKey": "editor.field.dataSource",
          "control": "dataSource",
          "section": "common"
        },
        {
          "key": "renderRule",
          "label": "显示规则",
          "labelKey": "editor.field.renderRule",
          "control": "select",
          "help": "默认 alwaysShow。",
          "helpKey": "editor.help.renderRule",
          "section": "common"
        },
        {
          "key": "parameter",
          "label": "刷新周期",
          "labelKey": "editor.field.refreshInterval",
          "control": "number",
          "step": 10,
          "help": "单位毫秒，默认 1000。",
          "helpKey": "editor.help.refreshInterval",
          "section": "common"
        },
        {
          "key": "rotation",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number",
          "step": 1,
          "section": "common"
        },
        {
          "key": "supportRecolor",
          "label": "跟随换色",
          "labelKey": "editor.field.supportRecolor",
          "control": "boolean",
          "section": "common",
          "help": "仅在根节点配置「动态颜色表」且引用素材开启「允许换色」时有效。",
          "helpKey": "editor.help.supportRecolor",
        },
        {
          "key": "ref",
          "label": "图片序列",
          "labelKey": "editor.field.imageSequence",
          "control": "reference"
        }
      ],
      "child": {
        "tag": "Param",
        "fields": [
          {
            "key": "value",
            "label": "阈值",
            "labelKey": "editor.field.threshold",
            "control": "number"
          }
        ]
      }
    },
    {
      "type": "DataItemPointer",
      "label": "旋转指针",
      "labelKey": "resource.typePointer",
      "group": "data",
      "groupKey": "resource.groupData",
      "description": "围绕图片内轴点旋转",
      "descriptionKey": "editor.description.dataItemPointer",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "source",
          "label": "数据源",
          "labelKey": "editor.field.dataSource",
          "control": "dataSource",
          "section": "common"
        },
        {
          "key": "renderRule",
          "label": "显示规则",
          "labelKey": "editor.field.renderRule",
          "control": "select",
          "help": "默认 alwaysShow。",
          "helpKey": "editor.help.renderRule",
          "section": "common"
        },
        {
          "key": "parameter",
          "label": "刷新周期",
          "labelKey": "editor.field.refreshInterval",
          "control": "number",
          "step": 10,
          "help": "单位毫秒，默认 1000。",
          "helpKey": "editor.help.refreshInterval",
          "section": "common"
        },
        {
          "key": "rotation",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number",
          "step": 1,
          "section": "common",
          "hidden": true
        },
        {
          "key": "supportRecolor",
          "label": "跟随换色",
          "labelKey": "editor.field.supportRecolor",
          "control": "boolean",
          "section": "common",
          "help": "仅在根节点配置「动态颜色表」且引用素材开启「允许换色」时有效。",
          "helpKey": "editor.help.supportRecolor",
        },
        {
          "key": "ref",
          "label": "指针图片",
          "labelKey": "editor.field.pointerImage",
          "control": "reference"
        },
        {
          "key": "valueStart",
          "label": "最小值",
          "labelKey": "editor.field.minValue",
          "control": "number"
        },
        {
          "key": "valueStartSource",
          "label": "最小值数据源",
          "labelKey": "editor.field.minValueSource",
          "control": "dataSource"
        },
        {
          "key": "valueRange",
          "label": "值跨度",
          "labelKey": "editor.field.valueRange",
          "control": "number"
        },
        {
          "key": "valueRangeSource",
          "label": "跨度数据源",
          "labelKey": "editor.field.rangeSource",
          "control": "dataSource"
        },
        {
          "key": "pivotX",
          "label": "轴点 X",
          "labelKey": "editor.field.pivotX",
          "control": "number"
        },
        {
          "key": "pivotY",
          "label": "轴点 Y",
          "labelKey": "editor.field.pivotY",
          "control": "number"
        },
        {
          "key": "angleStart",
          "label": "起始角度",
          "labelKey": "editor.field.startAngle",
          "control": "number"
        },
        {
          "key": "angleRange",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number"
        }
      ]
    },
    {
      "type": "DataItemArcProgressBar",
      "label": "圆弧进度",
      "labelKey": "resource.typeArcProgress",
      "group": "data",
      "groupKey": "resource.groupData",
      "description": "沿圆弧遮罩进度图片",
      "descriptionKey": "editor.description.dataItemArcProgressBar",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "source",
          "label": "数据源",
          "labelKey": "editor.field.dataSource",
          "control": "dataSource",
          "section": "common"
        },
        {
          "key": "renderRule",
          "label": "显示规则",
          "labelKey": "editor.field.renderRule",
          "control": "select",
          "help": "默认 alwaysShow。",
          "helpKey": "editor.help.renderRule",
          "section": "common"
        },
        {
          "key": "parameter",
          "label": "刷新周期",
          "labelKey": "editor.field.refreshInterval",
          "control": "number",
          "step": 10,
          "help": "单位毫秒，默认 1000。",
          "helpKey": "editor.help.refreshInterval",
          "section": "common"
        },
        {
          "key": "rotation",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number",
          "step": 1,
          "section": "common",
          "hidden": true
        },
        {
          "key": "supportRecolor",
          "label": "跟随换色",
          "labelKey": "editor.field.supportRecolor",
          "control": "boolean",
          "section": "common",
          "help": "仅在根节点配置「动态颜色表」且引用素材开启「允许换色」时有效。",
          "helpKey": "editor.help.supportRecolor",
        },
        {
          "key": "ref",
          "label": "进度图片",
          "labelKey": "editor.field.progressImage",
          "control": "reference"
        },
        {
          "key": "bg",
          "label": "背景图片",
          "labelKey": "editor.field.backgroundImage",
          "control": "reference"
        },
        {
          "key": "valueStart",
          "label": "最小值",
          "labelKey": "editor.field.minValue",
          "control": "number"
        },
        {
          "key": "valueStartSource",
          "label": "最小值数据源",
          "labelKey": "editor.field.minValueSource",
          "control": "dataSource"
        },
        {
          "key": "valueRange",
          "label": "值跨度",
          "labelKey": "editor.field.valueRange",
          "control": "number"
        },
        {
          "key": "valueRangeSource",
          "label": "跨度数据源",
          "labelKey": "editor.field.rangeSource",
          "control": "dataSource"
        },
        {
          "key": "endingStyle",
          "label": "端点样式",
          "labelKey": "editor.field.endingStyle",
          "control": "select"
        },
        {
          "key": "indicatorImage",
          "label": "指示图片",
          "labelKey": "editor.field.indicatorImage",
          "control": "reference"
        },
        {
          "key": "pivotX",
          "label": "圆心 X",
          "labelKey": "editor.field.centerX",
          "control": "number"
        },
        {
          "key": "pivotY",
          "label": "圆心 Y",
          "labelKey": "editor.field.centerY",
          "control": "number"
        },
        {
          "key": "angleStart",
          "label": "起始角度",
          "labelKey": "editor.field.startAngle",
          "control": "number"
        },
        {
          "key": "angleRange",
          "label": "圆弧角度",
          "labelKey": "editor.field.arcAngle",
          "control": "number"
        },
        {
          "key": "barRadius",
          "label": "半径",
          "labelKey": "editor.field.radius",
          "control": "number"
        },
        {
          "key": "barWidth",
          "label": "线宽",
          "labelKey": "editor.field.lineWidth",
          "control": "number"
        },
        {
          "key": "indicatorRadius",
          "label": "指示半径",
          "labelKey": "editor.field.indicatorRadius",
          "control": "number"
        }
      ]
    },
    {
      "type": "DataItemLineProgressBar",
      "label": "线性进度",
      "labelKey": "resource.typeLinearProgress",
      "group": "data",
      "groupKey": "resource.groupData",
      "description": "沿直线遮罩进度图片",
      "descriptionKey": "editor.description.dataItemLineProgressBar",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "source",
          "label": "数据源",
          "labelKey": "editor.field.dataSource",
          "control": "dataSource",
          "section": "common"
        },
        {
          "key": "renderRule",
          "label": "显示规则",
          "labelKey": "editor.field.renderRule",
          "control": "select",
          "help": "默认 alwaysShow。",
          "helpKey": "editor.help.renderRule",
          "section": "common"
        },
        {
          "key": "parameter",
          "label": "刷新周期",
          "labelKey": "editor.field.refreshInterval",
          "control": "number",
          "step": 10,
          "help": "单位毫秒，默认 1000。",
          "helpKey": "editor.help.refreshInterval",
          "section": "common"
        },
        {
          "key": "rotation",
          "label": "旋转角度",
          "labelKey": "editor.field.rotationAngle",
          "control": "number",
          "step": 1,
          "section": "common",
          "hidden": true
        },
        {
          "key": "supportRecolor",
          "label": "跟随换色",
          "labelKey": "editor.field.supportRecolor",
          "control": "boolean",
          "section": "common",
          "help": "仅在根节点配置「动态颜色表」且引用素材开启「允许换色」时有效。",
          "helpKey": "editor.help.supportRecolor",
        },
        {
          "key": "ref",
          "label": "进度图片",
          "labelKey": "editor.field.progressImage",
          "control": "reference"
        },
        {
          "key": "bg",
          "label": "背景图片",
          "labelKey": "editor.field.backgroundImage",
          "control": "reference"
        },
        {
          "key": "valueStart",
          "label": "最小值",
          "labelKey": "editor.field.minValue",
          "control": "number"
        },
        {
          "key": "valueStartSource",
          "label": "最小值数据源",
          "labelKey": "editor.field.minValueSource",
          "control": "dataSource"
        },
        {
          "key": "valueRange",
          "label": "值跨度",
          "labelKey": "editor.field.valueRange",
          "control": "number"
        },
        {
          "key": "valueRangeSource",
          "label": "跨度数据源",
          "labelKey": "editor.field.rangeSource",
          "control": "dataSource"
        },
        {
          "key": "endingStyle",
          "label": "端点样式",
          "labelKey": "editor.field.endingStyle",
          "control": "select"
        },
        {
          "key": "indicatorImage",
          "label": "指示图片",
          "labelKey": "editor.field.indicatorImage",
          "control": "reference"
        },
        {
          "key": "startX",
          "label": "起点 X",
          "labelKey": "editor.field.startX",
          "control": "number"
        },
        {
          "key": "startY",
          "label": "起点 Y",
          "labelKey": "editor.field.startY",
          "control": "number"
        },
        {
          "key": "endX",
          "label": "终点 X",
          "labelKey": "editor.field.endX",
          "control": "number"
        },
        {
          "key": "endY",
          "label": "终点 Y",
          "labelKey": "editor.field.endY",
          "control": "number"
        },
        {
          "key": "barWidth",
          "label": "线宽",
          "labelKey": "editor.field.lineWidth",
          "control": "number"
        },
        {
          "key": "offsetX",
          "label": "指示偏移 X",
          "labelKey": "editor.field.indicatorOffsetX",
          "control": "number"
        },
        {
          "key": "offsetY",
          "label": "指示偏移 Y",
          "labelKey": "editor.field.indicatorOffsetY",
          "control": "number"
        }
      ]
    },
    {
      "type": "Slot",
      "label": "组件槽位",
      "labelKey": "resource.typeWidget",
      "group": "composite",
      "groupKey": "resource.groupComposite",
      "description": "用户可选微件或可切换位置的组件槽位",
      "descriptionKey": "editor.description.slot",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "type",
          "label": "槽位类型",
          "labelKey": "editor.field.slotType",
          "control": "select",
          "hidden": true
        },
        {
          "key": "movable",
          "label": "支持移动",
          "labelKey": "editor.field.movable",
          "control": "boolean",
          "help": "在手表端自定义界面中是否允许用户移动该槽位的位置",
          "helpKey": "editor.help.slotMovable",
        }
      ],
      "child": {
        "tag": "Item",
        "fields": [
          {
            "key": "ref",
            "label": "引用资源",
            "labelKey": "editor.field.referencedResource",
            "control": "reference"
          }
        ]
      },
      "extraChildren": [
        {
          "tag": "Position",
          "fields": [
            {
              "key": "x",
              "label": "X 坐标",
              "labelKey": "editor.field.xCoordinate",
              "control": "number"
            },
            {
              "key": "y",
              "label": "Y 坐标",
              "labelKey": "editor.field.yCoordinate",
              "control": "number"
            }
          ]
        }
      ]
    },
    {
      "type": "Widget",
      "label": "组合组件",
      "labelKey": "resource.typeComposite",
      "group": "composite",
      "groupKey": "resource.groupComposite",
      "description": "组合多个资源的布局容器",
      "descriptionKey": "editor.description.widget",
      "fields": [
        {
          "key": "name",
          "label": "资源名称",
          "labelKey": "editor.field.resourceName",
          "control": "text"
        },
        {
          "key": "widgetName",
          "label": "显示名称",
          "labelKey": "editor.field.displayName",
          "control": "textOrReference"
        },
        {
          "key": "groupType",
          "label": "分组类型",
          "labelKey": "editor.field.groupType",
          "control": "select",
          "hidden": true
        },
        {
          "key": "jumpApp",
          "label": "点击启动应用",
          "labelKey": "editor.field.jumpApp",
          "control": "select",
          "previewSupport": "device"
        },
        {
          "key": "args",
          "label": "启动参数文件",
          "labelKey": "editor.field.argsFile",
          "control": "reference",
          "section": "application",
          "previewSupport": "device"
        },
        {
          "key": "w",
          "label": "宽度",
          "labelKey": "editor.field.width",
          "control": "number"
        },
        {
          "key": "h",
          "label": "高度",
          "labelKey": "editor.field.height",
          "control": "number"
        },
        {
          "key": "editBox",
          "label": "编辑区域图",
          "labelKey": "editor.field.editBox",
          "control": "reference",
          "previewSupport": "device"
        },
        {
          "key": "preview",
          "label": "组件预览图",
          "labelKey": "editor.field.widgetPreview",
          "control": "reference",
          "previewSupport": "device"
        },
        {
          "key": "flex_direction",
          "label": "排列方向",
          "labelKey": "editor.field.flexDirection",
          "control": "select",
          "section": "flex"
        },
        {
          "key": "justify_content",
          "label": "主轴对齐",
          "labelKey": "editor.field.mainAxisAlign",
          "control": "select",
          "section": "flex"
        },
        {
          "key": "align_content",
          "label": "多行对齐",
          "labelKey": "editor.field.multiLineAlign",
          "control": "select",
          "section": "flex"
        },
        {
          "key": "align_items",
          "label": "交叉轴对齐",
          "labelKey": "editor.field.crossAxisAlign",
          "control": "select",
          "section": "flex"
        },
        {
          "key": "gap",
          "label": "元素间距",
          "labelKey": "editor.field.elementGap",
          "control": "number",
          "section": "flex"
        }
      ],
      "child": {
        "tag": "Item",
        "fields": [
          {
            "key": "ref",
            "label": "引用资源",
            "labelKey": "editor.field.referencedResource",
            "control": "reference"
          },
          {
            "key": "x",
            "label": "X",
            "labelKey": "editor.field.x",
            "control": "number"
          },
          {
            "key": "y",
            "label": "Y",
            "labelKey": "editor.field.y",
            "control": "number"
          }
        ]
      }
    }
  ]
} as const;

export const DESCRIPTION_EDITOR_FIELDS = [
  {
    "key": "version",
    "label": "项目版本",
    "labelKey": "editor.field.projectVersion",
    "kind": "text",
    "valueType": "string",
    "required": true
  },
  {
    "key": "author",
    "label": "作者",
    "labelKey": "editor.field.author",
    "kind": "text",
    "valueType": "string"
  }
] as const;
