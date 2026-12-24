<template>
  <div ref="panel" class="palette-scroll bg-white p-4 bp-500:p-6 overflow-auto">
    <!-- Palette / Instructions: the selected view is filled. OMR has only instructions.
         No close button: the header's menu button stays visible above the palette, and the
         backdrop closes it on wider screens. -->
    <div
      v-if="!isOmrMode"
      class="flex rounded-xl border-2 border-primary overflow-hidden"
      role="group"
    >
      <button
        :class="tabClass(showPaletteButton)"
        :aria-pressed="showPaletteButton"
        type="button"
        @click="togglePalette"
        data-test="togglePalette"
      >{{ $t("palette.paletteTab") }}</button>
      <button
        :class="tabClass(showInstructionButton)"
        :aria-pressed="showInstructionButton"
        type="button"
        @click="toggleInstructions"
        data-test="toggleInstructions"
      >{{ $t("palette.instructionsTab") }}</button>
    </div>
      <InstructionPage
      v-if="showInstructionButton"
      :title="title"
      :subject="subject"
      :testFormat="testFormat"
      :maxMarks="maxMarks"
      :max-questions-allowed-to-attempt="numQuestions"
      :quizTimeLimit="quizTimeLimit"
      :questionSetStates = "questionSetStates"
      :is-omr-mode="isOmrMode"
      :compact="isDocked"
      data-test="instruction-page"
    />
    <div v-if="showPaletteButton && !isOmrMode" class="flex flex-col" data-test="question-palette">
      <!-- legend: on top in the drawer; pinned to the bottom of the docked panel, on a white
           strip so the tiles scrolling underneath don't show around it -->
      <div
        :class="isDocked ? 'order-last sticky bottom-0 z-10 mt-2 pt-2 pb-4 bg-white' : 'mt-4'"
        ref="legend"
        data-test="palette-legend"
      >
      <div class="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg bg-gray-100 px-3 py-2.5">
        <div
          v-for="key in legendKeys"
          :key="key.label"
          class="flex items-center gap-2 text-sm font-semibold text-gray-700 leading-tight"
        >
          <BaseIcon
            v-if="hasQuizEnded"
            :name="key.icon"
            iconClass="palette-legend-icon w-5 h-5 shrink-0"
            data-test="quizEndedIcon"
          ></BaseIcon>
          <span
            v-else
            class="w-5 h-5 shrink-0 rounded border-2"
            :class="key.swatchClass"
            data-test="quizInProgressIcon"
          ></span>
          <span>{{ key.label }}</span>
        </div>
      </div>
      </div>

      <!-- one card per section: name, instructions, its tiles -->
      <div
        v-for="(questionSetState, index) in questionSetStates" :key="index"
        class="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-3">
          <p :class="titleTextClass" :data-test="`paletteTitle-${index}`">{{ questionSetState.title }}</p>
          <div :class="instructionTextClass" :data-test="`paletteInstruction-${index}`" v-html="questionSetState.instructionText"></div>
          <div class="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-x-2 gap-y-3 justify-items-center">
            <PaletteItem
              v-for="(questionState, qindex) in questionSetState.paletteItems"
              class="hover:cursor-pointer"
              :key="qindex"
              :index="questionState.index"
              :hasQuizEnded="hasQuizEnded"
              :state="questionState.value"
              :isHighlighted="currentQuestionIndex == questionState.index"
              @click="navigateToQuestion(questionState.index)"
              :data-test="`paletteItem-${questionState.index}`"
            ></PaletteItem>
          </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import PaletteItem from "./Item.vue";
import BaseIcon from "@/components/UI/Icons/BaseIcon.vue";
import { paletteTileStateClass, paletteTileEndedStateClass, paletteEndedBadgeIcon } from "./Utils";
import InstructionPage from "@/components/InstructionPage.vue";
import { TimeLimit, questionSetPalette, quizTitleType, testFormat } from "@/types";
import { defineComponent, computed, onMounted, PropType, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";

export default defineComponent({
  components: {
    PaletteItem,
    BaseIcon,
    InstructionPage
  },
  props: {
    hasQuizEnded: {
      type: Boolean,
      default: false,
    },
    questionSetStates: {
      type: Array as PropType<questionSetPalette[]>,
      default: () => [],
    },
    currentQuestionIndex: {
      type: Number,
      default: 0,
    },
    title: {
      type: [null, String] as PropType<quizTitleType>,
      required: true,
    },
    subject: {
      type: String,
      required: true,
      default: "..",
    },
    numQuestions: {
      type: Number,
      required: true,
    },
    maxMarks: {
      type: Number,
      required: true
    },
    quizTimeLimit: {
      type: Object as PropType<TimeLimit> || null,
      default: null
    },
    testFormat: {
      type: [null, String] as PropType<testFormat>,
      default: null
    },
    isOmrMode: {
      type: Boolean,
      default: false,
    },
    /** docked beside the question on large screens (QuestionModal): legend pinned at the
     *  bottom, instructions in their narrow-panel sizing */
    isDocked: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, context) {
    function navigateToQuestion(questionIndex: number) {
      if (!props.isOmrMode) {
        context.emit("navigate", questionIndex);
      }
    }

    const { t } = useI18n();

    const state = reactive({
      instructionTextClass: "mt-1 text-sm leading-snug text-slate-500",
      titleTextClass: "text-base md:text-lg font-bold leading-tight whitespace-pre-wrap",
      // Set initial state based on isOmrMode
      showInstructions: props.isOmrMode,
      showPalette: !props.isOmrMode,
    });

    function toggleInstructions() {
      if (state.showInstructions == false) {
        state.showInstructions = !state.showInstructions;
        state.showPalette = !state.showPalette
      }
    };

    function togglePalette() {
      if (state.showPalette == false) {
        state.showPalette = !state.showPalette;
        state.showInstructions = !state.showInstructions;
      }
    }

    const showInstructionButton = computed(() => state.showInstructions == true)
    const showPaletteButton = computed(() => state.showPalette == true)

    const panel = ref<HTMLElement | null>(null);
    const legend = ref<HTMLElement | null>(null);

    /**
     * Scrolls the palette just enough to show the current question's tile, and not at all when
     * it is already visible. Sets scrollTop instead of using scrollIntoView, which could also
     * scroll the page.
     */
    function showCurrentTile() {
      const tile = panel.value?.querySelector('[aria-current="true"]');
      if (!panel.value || !tile) return;
      const gap = 12; // room for the tile's outline
      const panelBox = panel.value.getBoundingClientRect();
      const tileBox = tile.getBoundingClientRect();
      const top = panelBox.top + gap;
      // docked: the pinned legend covers the bottom of the panel
      const visibleBottom = props.isDocked && legend.value
        ? Math.min(panelBox.bottom, legend.value.getBoundingClientRect().top)
        : panelBox.bottom;
      const bottom = visibleBottom - gap;
      if (tileBox.top < top) panel.value.scrollTop -= top - tileBox.top;
      else if (tileBox.bottom > bottom) panel.value.scrollTop += tileBox.bottom - bottom;
    }
    // on opening the drawer, on a question change, and on coming back from Instructions
    onMounted(showCurrentTile);
    watch([() => props.currentQuestionIndex, showPaletteButton], showCurrentTile, { flush: "post" });

    // segmented toggle: the selected half is filled, the other is outlined
    function tabClass(isSelected: boolean) {
      return [
        "flex-1 py-2 px-3 text-sm bp-420:text-base font-bold",
        isSelected ? "bg-primary text-white" : "bg-white text-primary hover:bg-orange-50",
      ];
    }

    // in progress: the question's status; after the quiz: its result
    const legendKeys = computed(() =>
      props.hasQuizEnded
        ? [
            { state: "success", label: t("palette.correct") },
            { state: "error", label: t("palette.wrong") },
            { state: "neutral", label: t("palette.skipped") },
            { state: "partial-success", label: t("palette.partiallyCorrect") },
          ].map((key) => ({ ...key, icon: paletteEndedBadgeIcon[key.state], swatchClass: paletteTileEndedStateClass[key.state] }))
        : [
            { state: "success", label: t("palette.answered") },
            { state: "error", label: t("palette.notAnswered") },
            { state: "neutral", label: t("palette.notVisited") },
            { state: "review", label: t("palette.markedForReview") },
          ].map((key) => ({ ...key, icon: "", swatchClass: paletteTileStateClass[key.state] }))
    );

    return {
      ...state,
      panel,
      legend,
      navigateToQuestion,
      toggleInstructions,
      togglePalette,
      showInstructionButton,
      showPaletteButton,
      tabClass,
      legendKeys
    };
  },
  emits: ["navigate"],
});
</script>

<style scoped>
/* thin scrollbar in the Avanti orange (theme `primary`), so it reads as part of the palette */
.palette-scroll {
  scrollbar-width: thin;
  scrollbar-color: #f78000 transparent;
}
.palette-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.palette-scroll::-webkit-scrollbar-thumb {
  background: #f78000;
  border-radius: 9999px;
}

/* the round result icons are fixed 44px SVGs; scale them to the legend */
:deep(.palette-legend-icon svg) {
  width: 100%;
  height: 100%;
}
</style>
