<template>
  <section class="transect">
    <header><b>综合样带剖面</b><span>点选图层显隐 · 拖动图例 · 滑动定位</span>
      <button class="tool_card" @click="legendOpen=!legendOpen">{{legendOpen?'隐藏':'显示'}}图例</button>
      <button class="tool_card" @click="save">导出 PNG</button>
    </header>
      <div class="legendBar">
        <button
          v-for="item in legendItems"
          :key="item.key"
          type="button"
          class="tool_card"
          style="font-size: 14px"
          :class="{ active: visibleLayers[item.key] }"
          @click="toggleLayer(item.key)"
        >
          <span
            v-if="item.type !== 'icon'"
            class="legendSwatch"
            :style="{ background: item.color }"
          ></span>
          <img v-else class="legendIcon" :src="item.icon" :alt="item.label" />
          <span>{{ item.label }}</span>
        </button>
      </div>

      <div
        v-show="hasProfileData"
        ref="canvasWrap"
        class="canvasWrap"
        @mouseleave="handleCanvasLeave"
      >
        <canvas
          ref="profileCanvas"
          class="profileCanvas"
          @pointermove="handleCanvasMove" @pointerdown="handleCanvasMove"
        ></canvas>
        <div
          v-if="legendOpen && activeProfileLegendItems.length"
          ref="landUseLegendPanel"
          class="landUseLegendPanel"
          :style="{
            left: `${landUseLegendPos.left}px`,
            top: `${landUseLegendPos.top}px`,
          }"
        >
          <div class="landUseLegendHeader">
            <button
              class="legendSwitchBtn"
              @mousedown.stop
              @click="switchLegendType(-1)"
            >
              ◀
            </button>
            <div class="landUseLegendTitle" @mousedown="startLegendDrag">
              {{ activeProfileLegendTitle }}
            </div>
            <button
              class="legendSwitchBtn"
              @mousedown.stop
              @click="switchLegendType(1)"
            >
              ▶
            </button>
          </div>
          <div class="landUseLegendList">
            <div
              v-for="item in activeProfileLegendItems"
              :key="`${activeProfileLegendType}-${item.code}`"
              class="landUseLegendRow"
            >
              <img
                v-if="item.previewType === 'icon'"
                class="landUseLegendIcon"
                :src="item.icon"
                :alt="item.name"
              />
              <span
                v-else-if="item.previewType === 'texture'"
                class="legendTextureSwatch"
                :style="{ backgroundImage: `url(${item.texture})` }"
              ></span>
              <span
                v-else
                class="legendColorSwatch"
                :style="{ background: item.color || '#94a3b8' }"
              ></span>
              <span class="landUseLegendText"
                >{{ item.code }} - {{ item.name }}</span
              >
            </div>
          </div>
        </div>
        <div
          v-if="hoverTooltip.visible"
          ref="canvasTooltip"
          class="canvasTooltip"
          :style="{
            left: `${hoverTooltip.left}px`,
            top: `${hoverTooltip.top}px`,
          }"
        >

          <div class="tooltipTitle">
            距离(m) {{ hoverTooltip.data.distance }}
          </div>
          <div>经度 {{ hoverTooltip.data.lon }}</div>
          <div>纬度 {{ hoverTooltip.data.lat }}</div>

          <div v-if="hoverTooltip.data.alt">
            高程(m) {{ hoverTooltip.data.alt }}
          </div>
          <div v-if="hoverTooltip.data.geology">
            地质类型 {{ hoverTooltip.data.geology }}
          </div>
          <div v-if="hoverTooltip.data.athick">
            A层厚度(cm) {{ hoverTooltip.data.athick }}
          </div>
          <div v-if="hoverTooltip.data.ndvi">
            最大 NDVI ×100 {{ hoverTooltip.data.ndvi }}
          </div>
          <div v-if="hoverTooltip.data.clay">
            粘粒含量(%) {{ hoverTooltip.data.clay }}
          </div>
          <div v-if="hoverTooltip.data.silt">
            粉粒含量(%) {{ hoverTooltip.data.silt }}
          </div>
          <div v-if="hoverTooltip.data.sand">
            砂粒含量(%) {{ hoverTooltip.data.sand }}
          </div>
          <div v-if="hoverTooltip.data.soc">
            有机碳含量(%) {{ hoverTooltip.data.soc }}
          </div>
          <div v-if="hoverTooltip.data.soil">
            土壤类型 {{ hoverTooltip.data.soil }}
          </div>
          <div v-if="hoverTooltip.data.landUse">
            土地利用 {{ hoverTooltip.data.landUse }}
          </div>
        </div>
      </div>
  </section>
</template>
<script lang="ts">

export default {
  name: "AnalysisProfileCanvas",
  props: { samples: Array, cursor: Number },
  emits: ['locate'],
  data() {
    return {
      hoverIndex: -1,
      hoverTooltip: {
        visible: false,
        left: 0,
        top: 0,
        data: null,
      },
      tooltipSize: {
        width: 220,
        height: 220,
      },
      visibleLayers: {
        elevation: true,
        athick: true,
        ndvi: true,
        clay: true,
        silt: true,
        sand: true,
        soc: true,
        soil: true,
        geology: true,
        landUse: true,
      },
      layerAnimProgress: {
        elevation: 1,
        athick: 1,
        ndvi: 1,
        clay: 1,
        silt: 1,
        sand: 1,
        soc: 1,
        soil: 1,
        geology: 1,
        landUse: 1,
      },
      animFrameId: null,
      legendOpen:window.innerWidth>700,
      landUseName: {
        10: "雨浇耕地",
        11: "草本植物覆盖",
        20: "灌溉耕地",
        21: "开放落叶阔叶林",
        80: "开放落叶针叶林",
        81: "封闭常绿针叶林",
        62: "封闭落叶阔叶林",
        6: "开放常绿针叶林",
        82: "封闭落叶针叶林",
        8: "灌木",
        130: "草地",
        150: "稀疏植被",
        180: "湿地",
        190: "城镇",
        200: "裸地",
        14: "水体",
      },
      soilTypeName: {
        1: "灰色森林土",
        2: "类黑土",
        3: "黑钙土",
        6: "草甸土",
        7: "风沙土",
        8: "粗骨土",
      },
      geologyName: {
        1: "马兰黄土夹1～3层古土壤",
        2: "晚侏罗世二长花岗岩",
        3: "流纹岩、流纹质火山碎屑岩夹安山岩",
      },

      soilTypeColor: {
        1: "#8a8a8a", // 灰色森林土
        2: "#383838", // 类黑土
        3: "#7d0b10", // 黑钙土/深红棕
        6: "#6fb06b", // 草甸土
        7: "#d8de00", // 风沙土
        8: "#0b6418", // 粗骨土
      },
      geologyColor: {
        1: "#8ed64d",
        2: "#6950f0",
        3: "#6950f0",
      },
      geologyTextureUrls: {
        1: new URL("./dz/1.png", import.meta.url).href,
        2: new URL("./dz/2.png", import.meta.url).href,
        3: new URL("./dz/3.png", import.meta.url).href,
      },
      geologyTextureStyle: {
        scale: 0.44,
        alpha: 0.8,
      },
      landUseColor: {
        10: "#d8c77a",
        11: "#8bcf86",
        20: "#e6d394",
        21: "#5e9b4d",
        80: "#4f8750",
        81: "#35643e",
        62: "#3f7a3f",
        6: "#2f6b3c",
        82: "#2b5a3c",
        8: "#6ea36e",
        130: "#9fd17a",
        150: "#b9c98a",
        180: "#5aa7a7",
        190: "#8f8f8f",
        200: "#c9b38e",
        14: "#4e89c7",
      },
      iconUrls: {
        10: new URL("./icon/雨浇耕地.png", import.meta.url).href,
        11: new URL("./icon/草本植物.png", import.meta.url).href,
        20: new URL("./icon/灌溉耕地.png", import.meta.url).href,
        21: new URL("./icon/开放落叶阔叶林.png", import.meta.url).href,
        80: new URL("./icon/开放落叶针叶林.png", import.meta.url).href,
        81: new URL("./icon/封闭常绿针叶林.png", import.meta.url).href,
        62: new URL("./icon/封闭落叶阔叶林.png", import.meta.url).href,
        6: new URL("./icon/开放常绿针叶林.png", import.meta.url).href,
        82: new URL("./icon/封闭落叶针叶林.png", import.meta.url).href,
        8: new URL("./icon/灌木.png", import.meta.url).href,
        130: new URL("./icon/草地.png", import.meta.url).href,
        150: new URL("./icon/稀疏植被.png", import.meta.url).href,
        180: new URL("./icon/湿地.png", import.meta.url).href,
        190: new URL("./icon/城镇.png", import.meta.url).href,
        200: new URL("./icon/裸地.png", import.meta.url).href,
        14: new URL("./icon/水体.png", import.meta.url).href,
      },
      landUseHeights: {
        10: 5,
        21: 8,
        130: 15,
      },
      landUseIconHeightScale: {

        6: 2.55, // 开放常绿针叶林
        21: 2.4, // 开放落叶阔叶林
        62: 2.55, // 封闭落叶阔叶林
        80: 2.45, // 开放落叶针叶林
        81: 2.7, // 封闭常绿针叶林
        82: 2.5, // 封闭落叶针叶林
        150: 1.95, // 稀疏植被
        130: 0.8, // 草地
      },
      iconImages: {},
      geologyTextureImages: {},
      geologyTextureLegendUrls: {},
      resizeHandler: null,
      bandHeights: {
        athick: 1.1,
        ndvi: 4,
        clay: 0.9,
        silt: 0.9,
        sand: 0.9,
        soc: 0.9,
        soil: 3,
        geology: 3,
        landUse: 0,
      },
      landUseIconWidth: 36,
      valueBandColors: {
        athick: {
          stops: [
            { offset: 0, color: "#2c6f2b" },
            { offset: 0.55, color: "#d4c66a" },
            { offset: 1, color: "#6f1d13" },
          ],
          range: { min: 16.24, max: 127.15 },
        },
        clay: { light: "#dbeafe", dark: "#1d4ed8" },
        silt: { light: "#fef9c3", dark: "#a16207" },
        sand: { light: "#ffedd5", dark: "#c2410c" },
        soc: { light: "#dcfce7", dark: "#166534" },
      },
      profileScaleConfig: {

        targetVerticalExaggeration: 2.2,

        maxRangeScale: 2.4,

        topExtraBias: 0.28,
      },
      landUseLegendPos: {
        left: 10000,
        top: 14,
      },
      legendTypeOrder: ["landUse", "soil", "geology"],
      activeLegendType: "landUse",
      isLegendDragging: false,
      legendDragOffset: { x: 0, y: 0 },
      resizeRenderRaf:null, resizeObserver:null,
    };
  },
  computed: {
    profileData(){
      const points=this.samples.map(p=>{
        const [alt,,clay,sand,silt,soc,athick,soilCode,geology,ndvi,landUseCode]=p.values
        return {lon:p.lon,lat:p.lat,distance:Math.round(p.distance),alt,clay,sand,silt,soc,athick,
          soilCode,geologyCode:this.normalizeGeologyCode(geology),ndvi:ndvi*100,landUseCode}
      })
      const heights=points.map(p=>p.alt)
      return {points,minAlt:Math.min(...heights),maxAlt:Math.max(...heights)}
    },
    hasProfileData() {
      return !!(
        this.profileData &&
        Array.isArray(this.profileData.points) &&
        this.profileData.points.length
      );
    },
    legendItems() {
      return [
        { key: "elevation", label: "高程(m)", color: "#ece7c1" },
        {
          key: "athick",
          label: "A层厚度(cm)",
          color: "linear-gradient(90deg, #6f1d13, #d4c66a 55%, #2c6f2b)",
        },
        { key: "ndvi", label: "植被指数", color: "#4e1b0e" },
        {
          key: "clay",
          label: "粘粒含量(%)",
          color: "linear-gradient(90deg, #dbeafe, #1d4ed8)",
        },
        {
          key: "silt",
          label: "粉粒含量(%)",
          color: "linear-gradient(90deg, #fef9c3, #a16207)",
        },
        {
          key: "sand",
          label: "砂粒含量(%)",
          color: "linear-gradient(90deg, #ffedd5, #c2410c)",
        },
        {
          key: "soc",
          label: "有机碳含量(%)",
          color: "linear-gradient(90deg, #dcfce7, #166534)",
        },
        {
          key: "soil",
          label: "土壤类型",
          color: "linear-gradient(90deg, #8a8a8a, #0b6418)",
        },
        {
          key: "geology",
          label: "地质类型",
          color: "linear-gradient(90deg, #8ed64d, #6950f0)",
        },
        {
          key: "landUse",
          label: "土地利用类型",
          type: "icon",
          icon: this.iconUrls[130],
        },
      ];
    },
    activeProfileLegendType() {
      if (this.legendTypeOrder.includes(this.activeLegendType))
        return this.activeLegendType;
      return "landUse";
    },
    activeProfileLegendTitle() {
      const titleMap = {
        landUse: "剖面土地利用图例",
        soil: "剖面土壤类型图例",
        geology: "剖面地质类型图例",
      };
      return titleMap[this.activeProfileLegendType] || "剖面图例";
    },
    activeProfileLegendItems(): {code:number; name:string; icon?:string; texture?:string; color?:string; previewType:string}[] {
      if (!this.profileData || !Array.isArray(this.profileData.points))
        return [];
      const codeSet = new Set<number>();
      if (this.activeProfileLegendType === "landUse") {
        this.profileData.points.forEach((point) => {
          if (!Number.isFinite(point.landUseCode)) return;
          codeSet.add(Math.round(point.landUseCode));
        });
        return Array.from(codeSet)
          .sort((a, b) => a - b)
          .map((code) => ({
            code,
            name: this.landUseName[code] || "未知类型",
            icon: this.iconUrls[code],
            previewType: "icon",
          }))
          .filter((item) => !!item.icon);
      }
      if (this.activeProfileLegendType === "soil") {
        this.profileData.points.forEach((point) => {
          if (!Number.isFinite(point.soilCode)) return;
          codeSet.add(Math.round(point.soilCode));
        });
        return Array.from(codeSet)
          .sort((a, b) => a - b)
          .map((code) => ({
            code,
            name: this.soilTypeName[code] || "未知类型",
            color: this.soilTypeColor[code] || "#94a3b8",
            previewType: "color",
          }));
      }
      this.profileData.points.forEach((point) => {
        if (!Number.isFinite(point.geologyCode)) return;
        codeSet.add(Math.round(point.geologyCode));
      });
      return Array.from(codeSet)
        .sort((a, b) => a - b)
        .map((code) => ({
          code,
          name: this.geologyName[code] || "未知类型",
          texture:
            this.geologyTextureLegendUrls[code] ||
            this.geologyTextureUrls[code],
          color: this.geologyColor[code] || "#94a3b8",
          previewType:
            this.geologyTextureLegendUrls[code] || this.geologyTextureUrls[code]
              ? "texture"
              : "color",
        }));
    },
  },
  watch:{
    samples(){this.hoverTooltip.visible=false;this.scheduleProfileRender()},
    cursor(i){this.hoverIndex=i;this.scheduleProfileRender()},
    legendOpen(){this.$nextTick(this.keepLegendInBounds)}
  },
  mounted(){
    this.keepLegendInBounds()
    this.hoverIndex=this.cursor
    this.preloadIcons()
    this.preloadGeologyTextures()
    this.resizeObserver=new ResizeObserver(this.scheduleProfileRender)
    this.resizeObserver.observe(this.$refs.canvasWrap)
  },
  beforeUnmount(){
    this.resizeObserver.disconnect()
    cancelAnimationFrame(this.animFrameId)
    cancelAnimationFrame(this.resizeRenderRaf)
  },
  methods:{
    save(){
      const link=document.createElement('a')
      link.href=this.$refs.profileCanvas.toDataURL()
      link.download='综合样带剖面.png'
      link.click()
    },
    scheduleProfileRender() {
      if (this.resizeRenderRaf) return;
      this.resizeRenderRaf = requestAnimationFrame(() => {
        this.resizeRenderRaf = null;
        this.renderProfile();
        this.keepLegendInBounds();
      });
    },
    keepLegendInBounds() {
      const wrap = this.$refs.canvasWrap;
      const panel = this.$refs.landUseLegendPanel;
      if (!wrap || !panel) return;
      const maxLeft = Math.max(0, wrap.clientWidth - panel.offsetWidth - 8);
      const maxTop = Math.max(0, wrap.clientHeight - panel.offsetHeight);
      this.landUseLegendPos.left = Math.min(
        Math.max(this.landUseLegendPos.left, 0),
        maxLeft,
      );
      this.landUseLegendPos.top = Math.min(
        Math.max(this.landUseLegendPos.top, 0),
        maxTop,
      );
    },
    switchLegendType(step) {
      const list = this.legendTypeOrder;
      const currentIndex = Math.max(
        0,
        list.indexOf(this.activeProfileLegendType),
      );
      const nextIndex = (currentIndex + step + list.length) % list.length;
      this.activeLegendType = list[nextIndex];
      this.$nextTick(() => this.keepLegendInBounds());
    },
    startLegendDrag(e) {
      const wrap = this.$refs.canvasWrap;
      const panel = this.$refs.landUseLegendPanel;
      if (!wrap || !panel) return;
      e.preventDefault();
      this.isLegendDragging = true;
      const panelRect = panel.getBoundingClientRect();
      this.legendDragOffset.x = e.clientX - panelRect.left;
      this.legendDragOffset.y = e.clientY - panelRect.top;

      const onMouseMove = (event) => {
        if (!this.isLegendDragging) return;
        const wrapRect = wrap.getBoundingClientRect();
        const maxLeft = Math.max(0, wrap.clientWidth - panel.offsetWidth);
        const maxTop = Math.max(0, wrap.clientHeight - panel.offsetHeight);
        const nextLeft =
          event.clientX - wrapRect.left - this.legendDragOffset.x;
        const nextTop = event.clientY - wrapRect.top - this.legendDragOffset.y;
        this.landUseLegendPos.left = Math.min(Math.max(nextLeft, 0), maxLeft);
        this.landUseLegendPos.top = Math.min(Math.max(nextTop, 0), maxTop);
      };

      const onMouseUp = () => {
        this.isLegendDragging = false;
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
    },
    preloadIcons() {
      Object.entries(this.iconUrls).forEach(([code, url]) => {
        const img = new Image();
        img.onload = () => {
          this.iconImages[code] = img;
          this.renderProfile();
        };
        img.src = String(url);
      });
    },
    preloadGeologyTextures() {
      Object.entries(this.geologyTextureUrls).forEach(([code, url]) => {
        const img = new Image();
        img.onload = () => {
          const whiteTextureCanvas = this.createWhiteTextureCanvas(img);
          this.geologyTextureImages[code] = whiteTextureCanvas;
          const legendTextureCanvas = this.createWhiteTextureCanvas(img, {
            scale: 0.68,
            alpha: 1,
          });
          this.geologyTextureLegendUrls[code] =
            legendTextureCanvas.toDataURL("image/png");
          this.renderProfile();
        };
        img.src = String(url);
      });
    },
    createWhiteTextureCanvas(img, customStyle = null) {
      const canvas = document.createElement("canvas");
      const width = img.naturalWidth || img.width || 1;
      const height = img.naturalHeight || img.height || 1;
      const style = customStyle || this.geologyTextureStyle || {};
      const scale = Number.isFinite(style?.scale) ? style.scale : 1;
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));
      const alpha = Number.isFinite(style?.alpha)
        ? Math.max(0, Math.min(1, style.alpha))
        : 1;
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
      const data = imageData.data;

      ctx.putImageData(imageData, 0, 0);
      return canvas;
    },
    normalizeGeologyCode(rawCode) {
      if (!Number.isFinite(rawCode)) return null;
      const rounded = Math.round(rawCode);
      if (rounded === 255 || rounded === 0) return null;
      if (rounded >= 1 && rounded <= 3) return rounded;
      const normalized = Math.round(rounded / 10);
      if (normalized >= 1 && normalized <= 3) return normalized;
      return null;
    },
    toggleLayer(layerKey) {
      this.visibleLayers[layerKey] = !this.visibleLayers[layerKey];
      this.startLayerAnimation(layerKey);
    },
    startLayerAnimation(layerKey) {
      if (this.animFrameId) {
        cancelAnimationFrame(this.animFrameId);
        for(const key of Object.keys(this.visibleLayers)) if(key!==layerKey)this.layerAnimProgress[key]=Number(this.visibleLayers[key]);
        this.animFrameId = null;
      }
      const targetProgress = this.visibleLayers[layerKey] ? 1 : 0;
      const duration = 380;
      const startTime = performance.now();
      const startProgress = this.layerAnimProgress[layerKey];
      const delta = targetProgress - startProgress;

      const tick = (now) => {
        const elapsed = now - startTime;
        const t = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        this.layerAnimProgress[layerKey] = startProgress + delta * eased;
        this.renderProfile();
        if (t < 1) {
          this.animFrameId = requestAnimationFrame(tick);
        } else {
          this.layerAnimProgress[layerKey] = targetProgress;
          this.animFrameId = null;
          this.renderProfile();
        }
      };
      this.animFrameId = requestAnimationFrame(tick);
    },
    getDisplayName(code, dict) {
      if (!Number.isFinite(code)) return "无数据";
      const rounded = Math.round(code);
      return `${rounded} (${dict[rounded] || "未知"})`;
    },
    getNdviHeight(ndvi) {
      if (!Number.isFinite(ndvi)) return 0;
      const clamped = Math.max(0, Math.min(100, Number(ndvi)));
      const raw = (clamped / 100) * this.bandHeights.ndvi;
      return Number((raw * this.layerAnimProgress.ndvi).toFixed(3));
    },
    getValueRange(values) {
      const valid = values.filter((item) => Number.isFinite(item));
      if (!valid.length) return { min: 0, max: 1 };
      const min = Math.min(...valid);
      const max = Math.max(...valid);
      return {
        min,
        max: max <= min ? min + 1 : max,
      };
    },
    interpolateColor(lightHex, darkHex, ratio) {
      const toRgb = (hex) => {
        const normalized = (hex || "#888888")
          .replace("#", "")
          .padStart(6, "0")
          .slice(0, 6);
        return {
          r: parseInt(normalized.slice(0, 2), 16),
          g: parseInt(normalized.slice(2, 4), 16),
          b: parseInt(normalized.slice(4, 6), 16),
        };
      };
      const c1 = toRgb(lightHex);
      const c2 = toRgb(darkHex);
      const t = Math.max(0, Math.min(1, ratio));
      const r = Math.round(c1.r + (c2.r - c1.r) * t);
      const g = Math.round(c1.g + (c2.g - c1.g) * t);
      const b = Math.round(c1.b + (c2.b - c1.b) * t);
      return `rgb(${r}, ${g}, ${b})`;
    },
    getRampColor(colorRamp, ratio) {
      if (Array.isArray(colorRamp?.stops) && colorRamp.stops.length) {
        const stops = colorRamp.stops
          .map((item) => ({
            offset: Math.max(0, Math.min(1, Number(item.offset))),
            color: item.color || "#888888",
          }))
          .sort((a, b) => a.offset - b.offset);
        const t = Math.max(0, Math.min(1, ratio));
        if (t <= stops[0].offset) return stops[0].color;
        if (t >= stops[stops.length - 1].offset)
          return stops[stops.length - 1].color;
        for (let i = 0; i < stops.length - 1; i++) {
          const current = stops[i];
          const next = stops[i + 1];
          if (t >= current.offset && t <= next.offset) {
            const segmentRatio =
              next.offset === current.offset
                ? 0
                : (t - current.offset) / (next.offset - current.offset);
            return this.interpolateColor(
              current.color,
              next.color,
              segmentRatio,
            );
          }
        }
      }
      return this.interpolateColor(colorRamp?.light, colorRamp?.dark, ratio);
    },
    drawContinuousValueBand(
      ctx,
      xCoords,
      lowerValues,
      upperValues,
      valueSeries,
      colorRamp,
      minValue,
      maxValue,
      layout,
    ) {
      if (!xCoords.length || xCoords.length < 2) return;

      const range = colorRamp?.range || this.getValueRange(valueSeries);
      const sampleCount = xCoords.length;
      const safeValue = (index) => {
        if (Number.isFinite(valueSeries[index])) return valueSeries[index];
        for (let i = index - 1; i >= 0; i--) {
          if (Number.isFinite(valueSeries[i])) return valueSeries[i];
        }
        for (let i = index + 1; i < sampleCount; i++) {
          if (Number.isFinite(valueSeries[i])) return valueSeries[i];
        }
        return range.min;
      };

      const topPoints = xCoords.map((x, i) => [
        x,
        this.valueToY(upperValues[i], minValue, maxValue, layout),
      ]);
      const bottomPoints = xCoords.map((x, i) => [
        x,
        this.valueToY(lowerValues[i], minValue, maxValue, layout),
      ]);
      const topCP = this.getControlPoints(topPoints);
      const bottomCP = this.getControlPoints(bottomPoints);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(topPoints[0][0], topPoints[0][1]);
      for (let i = 0; i < topPoints.length - 1; i++) {
        const p2 = topPoints[i + 1];
        const cp = topCP[i];
        ctx.bezierCurveTo(cp.cp1x, cp.cp1y, cp.cp2x, cp.cp2y, p2[0], p2[1]);
      }
      ctx.lineTo(
        bottomPoints[bottomPoints.length - 1][0],
        bottomPoints[bottomPoints.length - 1][1],
      );
      for (let i = bottomPoints.length - 2; i >= 0; i--) {
        const cp = bottomCP[i];
        const p1 = bottomPoints[i];
        ctx.bezierCurveTo(cp.cp2x, cp.cp2y, cp.cp1x, cp.cp1y, p1[0], p1[1]);
      }
      ctx.closePath();

      const startX = xCoords[0];
      const endX = xCoords[sampleCount - 1];
      const gradient = ctx.createLinearGradient(startX, 0, endX, 0);
      for (let i = 0; i < sampleCount; i++) {
        const ratio = (safeValue(i) - range.min) / (range.max - range.min);
        const color = this.getRampColor(colorRamp, ratio);
        const stop = sampleCount === 1 ? 0 : i / (sampleCount - 1);
        gradient.addColorStop(stop, color);
      }
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.restore();
    },
    getChartState() {
      if (!this.profileData || !this.profileData.points.length) return null;
      const points = this.profileData.points;
      const minAlt = this.profileData.minAlt;

      const elevation = points.map((item) => {
        const heightContribution =
          (item.alt - minAlt) * this.layerAnimProgress.elevation;
        return minAlt + heightContribution;
      });

      const athickTop = elevation.map((value, index) => {
        const h = Number.isFinite(points[index].athick)
          ? this.bandHeights.athick * this.layerAnimProgress.athick
          : 0;
        return value + h;
      });
      const ndviTop = points.map((item, index) => {
        return athickTop[index] + this.getNdviHeight(item.ndvi);
      });
      const clayTop = ndviTop.map((value, index) => {
        const h = Number.isFinite(points[index].clay)
          ? this.bandHeights.clay * this.layerAnimProgress.clay
          : 0;
        return value + h;
      });
      const siltTop = clayTop.map((value, index) => {
        const h = Number.isFinite(points[index].silt)
          ? this.bandHeights.silt * this.layerAnimProgress.silt
          : 0;
        return value + h;
      });
      const sandTop = siltTop.map((value, index) => {
        const h = Number.isFinite(points[index].sand)
          ? this.bandHeights.sand * this.layerAnimProgress.sand
          : 0;
        return value + h;
      });
      const socTop = sandTop.map((value, index) => {
        const h = Number.isFinite(points[index].soc)
          ? this.bandHeights.soc * this.layerAnimProgress.soc
          : 0;
        return value + h;
      });

      const soilTop = socTop.map((value, index) => {
        const h = Number.isFinite(points[index].soilCode)
          ? 3 * this.layerAnimProgress.soil
          : 0;
        return value + h;
      });

      const geologyBase =
        minAlt - this.bandHeights.geology * this.layerAnimProgress.geology;
      const geologyBottom = elevation.map((value, index) => {
        if (!Number.isFinite(points[index].geologyCode)) return value;
        return geologyBase;
      });
      const geologyTop = elevation.slice();
      const landUseTop = soilTop.map((value, index) => {
        const h = Number.isFinite(points[index].landUseCode)
          ? this.bandHeights.landUse * this.layerAnimProgress.landUse
          : 0;
        return value + h;
      });
      const topMax = Math.max(...landUseTop.map((v) => v + 2));
      const minPlotValue = Math.min(...geologyBottom);

      return {
        points,
        minAlt,
        minPlotValue,
        maxAlt: topMax,
        elevation,
        athickTop,
        geologyBottom,
        ndviTop,
        clayTop,
        siltTop,
        sandTop,
        socTop,
        soilTop,
        geologyTop,
        landUseTop,
      };
    },
    resizeCanvas() {
      const wrap = this.$refs.canvasWrap;
      const canvas = this.$refs.profileCanvas;
      if (!wrap || !canvas) return null;
      const width = wrap.clientWidth || 1;
      const height = wrap.clientHeight || 1;
      const dpr = window.devicePixelRatio || 1;
      if(canvas.width!==Math.floor(width*dpr)) canvas.width = Math.floor(width * dpr);
      if(canvas.height!==Math.floor(height*dpr)) canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle='#0b2036'; ctx.fillRect(0,0,width,height); return { ctx, width, height };
    },
    getPlotLayout(width, height) {
      const left = 120;
      const right = 80;
      const top = 24;
      const bottom = 70;
      return {
        left,
        right,
        top,
        bottom,
        plotWidth: width - left - right,
        plotHeight: height - top - bottom,
      };
    },
    valueToY(value, minValue, maxValue, layout) {
      if (maxValue <= minValue) return layout.top + layout.plotHeight / 2;
      const ratio = (value - minValue) / (maxValue - minValue);
      return layout.top + layout.plotHeight - ratio * layout.plotHeight;
    },
    indexToX(index, total, layout) {
      if (total <= 1) return layout.left;
      return layout.left + (index / (total - 1)) * layout.plotWidth;
    },
    buildLayerPolygon(
      xCoords,
      lowerValues,
      upperValues,
      minValue,
      maxValue,
      layout,
    ) {
      const topPoints = xCoords.map((x, index) => [
        x,
        this.valueToY(upperValues[index], minValue, maxValue, layout),
      ]);
      const bottomPoints = xCoords
        .map((x, index) => [
          x,
          this.valueToY(lowerValues[index], minValue, maxValue, layout),
        ])
        .reverse();
      return [...topPoints, ...bottomPoints];
    },
    getControlPoints(points, tension = 0.3) {
      const cp = [];
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[i === 0 ? i : i - 1];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2 === points.length ? i + 1 : i + 2];

        cp.push({
          cp1x: p1[0] + (p2[0] - p0[0]) * tension,
          cp1y: p1[1] + (p2[1] - p0[1]) * tension,
          cp2x: p2[0] - (p3[0] - p1[0]) * tension,
          cp2y: p2[1] - (p3[1] - p1[1]) * tension,
        });
      }
      return cp;
    },
    drawPolygon(ctx, points, fillStyle, strokeStyle = null, lineWidth = 1) {
      if (points.length < 2) return;
      const half = Math.floor(points.length / 2);
      const topPoints = points.slice(0, half); // 顶层起伏线
      const bottomPoints = points.slice(half); // 底层闭合线

      ctx.beginPath();
      ctx.moveTo(topPoints[0][0], topPoints[0][1]);

      const cp = this.getControlPoints(topPoints);
      for (let i = 0; i < topPoints.length - 1; i++) {
        const p2 = topPoints[i + 1];
        ctx.bezierCurveTo(
          cp[i].cp1x,
          cp[i].cp1y,
          cp[i].cp2x,
          cp[i].cp2y,
          p2[0],
          p2[1],
        );
      }

      bottomPoints.forEach((p) => ctx.lineTo(p[0], p[1]));

      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      if (strokeStyle) {
        ctx.lineWidth = lineWidth;
        ctx.strokeStyle = strokeStyle;
        ctx.stroke();
      }
    },
    drawSegmentBand(
      ctx,
      xCoords,
      lowerValues,
      upperValues,
      codes,
      colorMap,
      minValue,
      maxValue,
      layout,
      textureMap = null,
    ) {
      const topPoints = xCoords.map((x, i) => [
        x,
        this.valueToY(upperValues[i], minValue, maxValue, layout),
      ]);
      const bottomPoints = xCoords.map((x, i) => [
        x,
        this.valueToY(lowerValues[i], minValue, maxValue, layout),
      ]);

      const topCP = this.getControlPoints(topPoints);
      const botCP = this.getControlPoints(bottomPoints);

      let i = 0;

      while (i < xCoords.length - 1) {
        const currentCode = codes[i];

        if (!Number.isFinite(currentCode)) {
          i++;
          continue;
        }

        let j = i;
        while (j < xCoords.length - 1 && codes[j] === currentCode) {
          j++;
        }

        ctx.beginPath();
        ctx.moveTo(topPoints[i][0], topPoints[i][1]);

        for (let k = i; k < j; k++) {
          ctx.bezierCurveTo(
            topCP[k].cp1x,
            topCP[k].cp1y,
            topCP[k].cp2x,
            topCP[k].cp2y,
            topPoints[k + 1][0],
            topPoints[k + 1][1],
          );
        }

        ctx.lineTo(bottomPoints[j][0], bottomPoints[j][1]);

        for (let k = j - 1; k >= i; k--) {
          ctx.bezierCurveTo(
            botCP[k].cp2x,
            botCP[k].cp2y,
            botCP[k].cp1x,
            botCP[k].cp1y,
            bottomPoints[k][0],
            bottomPoints[k][1],
          );
        }

        ctx.closePath();

        const roundedCode = Math.round(currentCode);
        const textureSource = textureMap ? textureMap[roundedCode] : null;
        if (textureSource) {
          const pattern = ctx.createPattern(textureSource, "repeat");
          if (pattern) {
            ctx.fillStyle = pattern;
            ctx.fill();
          }
        } else {
          const currentColorMap = colorMap || {};
          ctx.fillStyle = currentColorMap[roundedCode] || "#94a3b8";
          ctx.fill();
        }

        ctx.strokeStyle = "rgba(255,255,255,0.15)";
        ctx.lineWidth = 1;
        ctx.stroke();

        i = j;
      }
    },
    drawAxes(ctx, width, height, layout, minValue, maxValue, points) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.4)";
      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.moveTo(layout.left, layout.top);
      ctx.lineTo(layout.left, layout.top + layout.plotHeight);
      ctx.lineTo(
        layout.left + layout.plotWidth,
        layout.top + layout.plotHeight,
      );
      ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.font = "12px Microsoft YaHei";
      ctx.textAlign = "left";
      ctx.fillText("高度 (m)", layout.left - 45, layout.top - 12);

      ctx.textAlign = "right";
      const steps = 5;
      for (let i = 0; i <= steps; i++) {
        const value = minValue + ((maxValue - minValue) * i) / steps;
        const y = this.valueToY(value, minValue, maxValue, layout);
        ctx.fillText(value.toFixed(1), layout.left - 10, y + 4);

        ctx.beginPath();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(255,255,255,0.1)";
        ctx.moveTo(layout.left, y);
        ctx.lineTo(layout.left + layout.plotWidth, y);
        ctx.stroke();
      }

      ctx.setLineDash([]);
      ctx.textAlign = "center";
      const tickCount = Math.min(8, points.length - 1);
      for (let i = 0; i <= tickCount; i++) {
        const idx = Math.round((i / tickCount) * (points.length - 1));
        const x = this.indexToX(idx, points.length, layout);
        ctx.fillText(
          points[idx].distance,
          x,
          layout.top + layout.plotHeight + 20,
        );
      }

      ctx.fillText(
        "距离 (m)",
        layout.left + layout.plotWidth / 2,
        layout.top + layout.plotHeight + 40,
      );
      ctx.restore();
    },
    computeLandUseAdjustedMaxValue(
      xCoords,
      landUseTop,
      points,
      layout,
      minValue,
      baseMaxValue,
    ) {

      return baseMaxValue;
    },
    getAdaptiveYAxisDomain(chartState, layout) {
      const baseMin = chartState.minPlotValue - 1;
      const baseMax = chartState.maxAlt + 3;
      const contentRange = Math.max(1, baseMax - baseMin);
      const points = chartState.points || [];
      const totalDistance =
        points.length > 1
          ? Math.max(1, points[points.length - 1].distance - points[0].distance)
          : 1;
      const plotWidth = Math.max(layout.plotWidth, 1);
      const plotHeight = Math.max(layout.plotHeight, 1);
      const targetVE =
        this.profileScaleConfig?.targetVerticalExaggeration || 2.2;
      const maxRangeScale = this.profileScaleConfig?.maxRangeScale || 2.4;
      const rawTopExtraBias = this.profileScaleConfig?.topExtraBias;
      const topExtraBias = Number.isFinite(rawTopExtraBias)
        ? Math.min(Math.max(rawTopExtraBias, 0), 1)
        : 0.28;

      const adaptiveRangeRaw =
        (totalDistance * plotHeight) / (plotWidth * targetVE);
      const adaptiveRange = Math.max(
        contentRange,
        Math.min(adaptiveRangeRaw, contentRange * maxRangeScale),
      );

      const topExtra = Math.max(0, adaptiveRange - contentRange) * topExtraBias;

      return {
        minValue: baseMin,
        maxValue: baseMax + topExtra,
      };
    },
    drawLandUseIcons(
      ctx,
      xCoords,
      landUseTop,
      minValue,
      maxValue,
      layout,
      points,
    ) {
      if (!this.visibleLayers.landUse && this.layerAnimProgress.landUse <= 0)
        return;

      ctx.globalAlpha = this.layerAnimProgress.landUse;
      let lastDrawX = -Infinity;

      const iconWidth = Number.isFinite(this.landUseIconWidth)
        ? this.landUseIconWidth
        : 36;
      const topPadding = 6;
      const minSpacing = 4;

      points.forEach((point, index) => {
        if (!Number.isFinite(point.landUseCode)) return;
        const code = Math.round(point.landUseCode);
        const img = this.iconImages[code];
        if (!img) return;

        const x = xCoords[index];

        const baseY = this.valueToY(
          landUseTop[index],
          minValue,
          maxValue,
          layout,
        );
        const rawScale = this.landUseIconHeightScale[code];
        const heightScale = Number.isFinite(rawScale) ? rawScale : 1;
        const naturalHeight = iconWidth * heightScale;
        const availableHeight = Math.max(10, baseY - layout.top - topPadding);
        const fitScale = Math.min(
          1,
          availableHeight / Math.max(naturalHeight, 1),
        );
        const drawWidth = iconWidth * fitScale;
        const drawHeight = naturalHeight * fitScale;
        const desiredTopY = baseY - drawHeight;
        ctx.drawImage(
          img,
          x - drawWidth / 2,
          desiredTopY,
          drawWidth,
          drawHeight,
        );

        lastDrawX = x;
      });
      ctx.globalAlpha = 1;
    },

    drawHoverGuide(ctx, x, layout) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(x, layout.top);
      ctx.lineTo(x, layout.top + layout.plotHeight);
      ctx.stroke();
      ctx.restore();
    },
    renderProfile() {
      const res = this.resizeCanvas();
      if (!res) return;
      const { ctx, width, height } = res;

      const chartState = this.getChartState();

      if (!chartState) {
        return;
      }

      const layout = this.getPlotLayout(width, height);
      const xCoords = chartState.points.map((_, i) =>
        this.indexToX(i, chartState.points.length, layout),
      );

      const axisDomain = this.getAdaptiveYAxisDomain(chartState, layout);
      const minValue = axisDomain.minValue;
      let maxValue = axisDomain.maxValue;
      maxValue = this.computeLandUseAdjustedMaxValue(
        xCoords,
        chartState.landUseTop,
        chartState.points,
        layout,
        minValue,
        maxValue,
      );

      this.drawAxes(
        ctx,
        width,
        height,
        layout,
        minValue,
        maxValue,
        chartState.points,
      );

      if (this.layerAnimProgress.geology > 0) {
        ctx.globalAlpha = this.layerAnimProgress.geology;
        this.drawSegmentBand(
          ctx,
          xCoords,
          chartState.geologyBottom,
          chartState.geologyTop,
          chartState.points.map((p) => p.geologyCode),
          this.geologyColor,
          minValue,
          maxValue,
          layout,
          this.geologyTextureImages,
        );
      }

      if (this.layerAnimProgress.elevation > 0) {
        const grad = ctx.createLinearGradient(
          0,
          layout.top,
          0,
          layout.top + layout.plotHeight,
        );
        grad.addColorStop(0, "rgba(236, 231, 193, 0.7)");
        grad.addColorStop(1, "rgba(236, 231, 193, 0.28)");
        const elevationBandThickness = 0.9 * this.layerAnimProgress.elevation;
        const elevationBase = chartState.elevation.map(
          (v) => v - elevationBandThickness,
        );
        const poly = this.buildLayerPolygon(
          xCoords,
          elevationBase,
          chartState.elevation,
          minValue,
          maxValue,
          layout,
        );
        this.drawPolygon(ctx, poly, grad, "rgba(255,255,255,0.2)", 1);
      }

      if (this.layerAnimProgress.athick > 0) {
        ctx.globalAlpha = this.layerAnimProgress.athick;
        this.drawContinuousValueBand(
          ctx,
          xCoords,
          chartState.elevation,
          chartState.athickTop,
          chartState.points.map((p) => p.athick),
          this.valueBandColors.athick,
          minValue,
          maxValue,
          layout,
        );
      }

      if (this.layerAnimProgress.ndvi > 0) {
        ctx.globalAlpha = this.layerAnimProgress.ndvi;
        const ndviPoly = this.buildLayerPolygon(
          xCoords,
          chartState.athickTop,
          chartState.ndviTop,
          minValue,
          maxValue,
          layout,
        );
        this.drawPolygon(ctx, ndviPoly, "#4e1b0e");
      }
      if (this.layerAnimProgress.clay > 0) {
        ctx.globalAlpha = this.layerAnimProgress.clay;
        this.drawContinuousValueBand(
          ctx,
          xCoords,
          chartState.ndviTop,
          chartState.clayTop,
          chartState.points.map((p) => p.clay),
          this.valueBandColors.clay,
          minValue,
          maxValue,
          layout,
        );
      }
      if (this.layerAnimProgress.silt > 0) {
        ctx.globalAlpha = this.layerAnimProgress.silt;
        this.drawContinuousValueBand(
          ctx,
          xCoords,
          chartState.clayTop,
          chartState.siltTop,
          chartState.points.map((p) => p.silt),
          this.valueBandColors.silt,
          minValue,
          maxValue,
          layout,
        );
      }
      if (this.layerAnimProgress.sand > 0) {
        ctx.globalAlpha = this.layerAnimProgress.sand;
        this.drawContinuousValueBand(
          ctx,
          xCoords,
          chartState.siltTop,
          chartState.sandTop,
          chartState.points.map((p) => p.sand),
          this.valueBandColors.sand,
          minValue,
          maxValue,
          layout,
        );
      }
      if (this.layerAnimProgress.soc > 0) {
        ctx.globalAlpha = this.layerAnimProgress.soc;
        this.drawContinuousValueBand(
          ctx,
          xCoords,
          chartState.sandTop,
          chartState.socTop,
          chartState.points.map((p) => p.soc),
          this.valueBandColors.soc,
          minValue,
          maxValue,
          layout,
        );
      }

      if (this.layerAnimProgress.soil > 0) {
        ctx.globalAlpha = this.layerAnimProgress.soil;
        this.drawSegmentBand(
          ctx,
          xCoords,
          chartState.socTop,
          chartState.soilTop,
          chartState.points.map((p) => p.soilCode),
          this.soilTypeColor,
          minValue,
          maxValue,
          layout,
        );
      }

      if (this.layerAnimProgress.landUse > 0) {
        ctx.globalAlpha = this.layerAnimProgress.landUse;
        this.drawSegmentBand(
          ctx,
          xCoords,
          chartState.soilTop, // 底边接着土壤的顶边
          chartState.landUseTop, // 顶面是我们刚刚恢复计算的 landUseTop
          chartState.points.map((p) => p.landUseCode),
          this.landUseColor, // 引用你在 data 中配好的 landUseColor 字典
          minValue,
          maxValue,
          layout,
        );
      }

      this.drawLandUseIcons(
        ctx,
        xCoords,
        chartState.landUseTop,
        minValue,
        maxValue,
        layout,
        chartState.points,
      );

      if (this.hoverIndex >= 0 && this.hoverIndex < xCoords.length) {
        this.drawHoverGuide(ctx, xCoords[this.hoverIndex], layout);
      }

      ctx.globalAlpha = 1;
    },
    handleCanvasMove(event) {
      const chartState = this.profileData;
      const wrap = this.$refs.canvasWrap;
      if (!chartState || !wrap) return;

      const rect = wrap.getBoundingClientRect();
      const layout = this.getPlotLayout(rect.width, rect.height);
      const localX = event.clientX - rect.left;
      const localY = event.clientY - rect.top;

      const inPlot =
        localX >= layout.left &&
        localX <= layout.left + layout.plotWidth &&
        localY >= layout.top &&
        localY <= layout.top + layout.plotHeight;

      if (!inPlot) {
        this.handleCanvasLeave();
        return;
      }

      const total = chartState.points.length;
      const ratio = (localX - layout.left) / layout.plotWidth;
      const index = Math.max(
        0,
        Math.min(total - 1, Math.round(ratio * (total - 1))),
      );
      this.hoverIndex = index;
      const point = chartState.points[index];

      const padding = 12;
      let tipEl = this.$refs.canvasTooltip;
      let tipW = 240;
      let tipH = 240;

      if (tipEl) {
        tipW = tipEl.offsetWidth || 240;
        tipH = tipEl.offsetHeight || 240;
      }

      const wrapWidth = rect.width;
      const wrapHeight = rect.height;

      let leftPos = localX + 18;
      let topPos = localY + 18;

      if (leftPos + tipW > wrapWidth - padding) {
        leftPos = localX - tipW - 18;
      }

      if (leftPos < padding) {
        leftPos = padding;
      }

      if (topPos + tipH > wrapHeight - padding) {
        topPos = localY - tipH - 18;
      }

      if (topPos < padding) {
        topPos = padding;
      }

      this.hoverTooltip = {
        visible: true,
        left: leftPos,
        top: topPos,
        data: {

          distance: point.distance,
          lon: point.lon.toFixed(6),
          lat: point.lat.toFixed(6),

          ...(this.visibleLayers.elevation && { alt: point.alt.toFixed(2) }),
          ...(this.visibleLayers.geology && {
            geology: this.getDisplayName(point.geologyCode, this.geologyName),
          }),
          ...(this.visibleLayers.athick && {
            athick: Number.isFinite(point.athick)
              ? `${point.athick.toFixed(2)} cm`
              : "无数据",
          }),
          ...(this.visibleLayers.ndvi && {
            ndvi: Number.isFinite(point.ndvi)
              ? point.ndvi.toFixed(4)
              : "无数据",
          }),
          ...(this.visibleLayers.clay && {
            clay: Number.isFinite(point.clay)
              ? point.clay.toFixed(4)
              : "无数据",
          }),
          ...(this.visibleLayers.silt && {
            silt: Number.isFinite(point.silt)
              ? point.silt.toFixed(4)
              : "无数据",
          }),
          ...(this.visibleLayers.sand && {
            sand: Number.isFinite(point.sand)
              ? point.sand.toFixed(4)
              : "无数据",
          }),
          ...(this.visibleLayers.soc && {
            soc: Number.isFinite(point.soc) ? point.soc.toFixed(4) : "无数据",
          }),
          ...(this.visibleLayers.soil && {
            soil: this.getDisplayName(point.soilCode, this.soilTypeName),
          }),
          ...(this.visibleLayers.landUse && {
            landUse: this.getDisplayName(point.landUseCode, this.landUseName),
          }),
        },
      };
      this.$emit('locate',index)
      this.scheduleProfileRender()
    },
    handleCanvasLeave(){ this.hoverTooltip.visible=false },
  }
}
</script>
<style scoped>
.legendBar {
  display: flex;
  gap: 10px;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;

  padding: 10px 12px 6px;
}

.legendItem {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #dce7f5;
  /* background: rgba(255, 255, 255, 0.08); */
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 999px;
  padding: 6px 12px;
  cursor: pointer;
  transition: all 0.3s ease;
  background: rgba(255, 255, 255, 0.05);
}

.legendItem.active {
  background: rgba(255, 255, 255, 0.18);
  border-color: rgba(255, 255, 255, 0.42);
}

.legendItem:hover {
  background: rgba(255, 255, 255, 0.15);
}

.legendSwatch {
  width: 18px;
  height: 10px;
  border-radius: 3px;
  display: inline-block;
}

.legendIcon {
  width: 18px;
  height: 18px;
  object-fit: contain;
}

.canvasWrap {
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
  height: calc(100% - 134px);
}

.profileCanvas {
  width: 100%;
  height: 100%;
  display: block;
  /* 背景与工具面板保持一致的深蓝夜景渐变 */
  /* background: linear-gradient(180deg, #0b2345 0%, #051226 100%); */
}

.canvasTooltip {
  position: absolute;
  z-index: 9999;
  min-width: 220px;
  pointer-events: none;
  padding: 10px 12px;
  border-radius: 8px;
  background: rgba(6, 18, 35, 0.95);
  border: 1px solid rgba(112, 184, 255, 0.5);
  color: #e9f6ff;
  line-height: 1.7;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
}

.landUseLegendPanel {
  position: absolute;
  z-index: 3;
  width: 210px;
  max-height: 300px;
  padding: 10px 10px 8px;
  border-radius: 10px;
  background: rgba(6, 18, 35, 0.88);
  border: 1px solid rgba(143, 210, 255, 0.45);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.3);
}

.landUseLegendTitle {
  font-size: 13px;
  color: #8fd2ff;
  font-weight: 700;
  margin-bottom: 8px;
  cursor: move;
  user-select: none;
  text-align: center;
  flex: 1;
}

.landUseLegendHeader {
  display: flex;
  align-items: center;
  gap: 6px;
}

.legendSwitchBtn {
  width: 22px;
  height: 22px;
  border: 1px solid rgba(143, 210, 255, 0.45);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  color: #d9eeff;
  cursor: pointer;
  line-height: 1;
  padding: 0;
}

.legendSwitchBtn:hover {
  background: rgba(255, 255, 255, 0.16);
}

.landUseLegendList {
  max-height: 250px;
  overflow-y: auto;
  padding-right: 4px;
}

.landUseLegendRow {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.12);
}

.landUseLegendRow:last-child {
  border-bottom: none;
}

.landUseLegendIcon {
  width: 24px;
  height: 24px;
  object-fit: contain;
  flex: 0 0 24px;
}

.landUseLegendText {
  font-size: 12px;
  color: #e9f6ff;
  line-height: 1.4;
}

.legendColorSwatch,
.legendTextureSwatch {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  flex: 0 0 28px;
}

.legendTextureSwatch {
  background-color: rgba(10, 24, 45, 0.95);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.18);
  background-size: 18px 18px;
  background-repeat: repeat;
  background-position: center;
}

.tooltipTitle {
  font-weight: 700;
  color: #8fd2ff;
  margin-bottom: 4px;
}
.tool_card {
  padding: 0 12px;
  border-radius: 8px;
  font-size: 0.8rem;
  line-height: 30px;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.2s ease;
  background: linear-gradient(135deg, var(--bg-card) 0%, #252b45 100%);
  border: 1px solid rgba(255, 255, 255, 0.05);
}

.tool_card:hover {
  transform: translateY(-2px);
  color: var(--text-main);
  box-shadow: var(--shadow-hover);
}

.tool_card.active {
  color: #fff;
  border-color: rgba(74, 144, 164, 0.7);
  box-shadow: 0 0 0 1px rgba(74, 144, 164, 0.25) inset;
}
.transect{--text-muted:#a6b6ca;--bg-card:#14283f;--text-main:#fff;background:linear-gradient(#132e49,#071628);border:1px solid #31516a;border-radius:12px;margin:12px 0;padding:12px}
header{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header b{color:#61e2cd;font-size:16px}
header span{margin-right:auto;color:#a6b6ca}
.canvasWrap{height:430px;resize:vertical;overflow:hidden;min-height:320px;max-height:80vh}
.legendBar{justify-content:start;padding:12px 0;gap:6px}
.tool_card{font-size:12px!important;padding:0 8px;display:inline-flex;align-items:center;gap:5px}
.tool_card.active{background:#16475b;border-color:#37bda9}
.landUseLegendPanel{max-width:48%;max-height:75%;overflow:auto}
.profileCanvas{touch-action:pan-y}
</style>
