<template>
  <!-- compact: shown inside the narrow docked palette (~290px) on a wide window, where the
       viewport-based sizes (sm:/md:/bp-420:) would apply and squeeze the text -->
  <div :class="{ 'instructions-compact': compact }">
    <h4 class="text-lg font-bold m-6">Test Paper Overview</h4>
    <!-- Table -->
    <table class="table-auto mx-auto md:mx-0 m-4">
      <!-- row 1 -->
      <tr>
        <th class="border-black border-1 text-left px-4 py-2">Test Name</th>
        <td class="border-black border-1 px-4 py-2" data-test="title">
          {{ $props.title }}
        </td>
      </tr>
      <!-- row 2 -->
      <tr>
        <th class="border-black border-1 text-left px-4 py-2">Test Format</th>
        <td class="border-black border-1 px-4 py-2" data-test="test-format">
          {{ testFormatMapping.get($props.testFormat || "") }}
        </td>
      </tr>
      <!-- row 3 -->
      <tr>
        <th class="border-black border-1 text-left px-4 py-2">Duration</th>
        <td class="border-black border-1 px-4 py-2" data-test="quiz-time-limit">
          {{ formattedDuration }}
        </td>
      </tr>
      <!-- row 4 -->
      <tr>
        <th class="border-black border-1 text-left px-4 py-2">Total Marks</th>
        <td class="border-black border-1 px-4 py-2" data-test="total-marks">
          {{ $props.maxMarks }} Marks
        </td>
      </tr>
      <!-- row 5 -->
      <tr>
        <th class="border-black border-1 text-left px-4 py-2">
          No. of Questions
        </th>
        <td class="border-black border-1 px-4 py-2" data-test="num-questions">
          {{ $props.maxQuestionsAllowedToAttempt }}
        </td>
      </tr>
      <!-- row 6 -->
      <tr>
        <th class="border-black border-1 text-left px-4 py-2">Subjects</th>
        <td class="border-black border-1 px-4 py-2" data-test="subject">
          {{ $props.subject|| "..." }}
        </td>
      </tr>
    </table>
    <!-- Test Paper Pattern(if FST) -->
    <div v-if="isTestFST" data-test="test-fst">
      <h4 class="text-lg font-bold m-6">Test Paper Pattern</h4>
      <!-- Printing subjects extracted from questionSet.title -->
      <p class="ml-6 mr-4 mb-2">
        The following are the subjects in the test:
        <strong>
          <span v-for="(part, index) in subjectNames" :key="part">
            {{ index > 0 ? ", " : "" }}{{ part }}
          </span></strong
        >
      </p>
      <!-- iterating over every questionset and printing title and its description -->
      <div v-for="(questionSetState, index) in questionSetStates" :key="index">
        <li
          class="text-base mt-2 ml-7 font-semibold leading-none mr-4"
          :data-test="`questionSetTitle-${index}`"
        >
          {{ questionSetState.title }}
        </li>
        <div
          class="text-base mx-2 mb-4 leading-tight text-slate-500 ml-12 mr-4"
          :data-test="`questionSetInstruction-${index}`"
          v-html="questionSetState.instructionText"
        ></div>
      </div>
    </div>
    <!-- general Instruction -->
    <!-- Language Toggle Button next to General Instructions -->
    <div class="flex justify-between items-center m-6">
      <h4 class="text-lg font-bold">{{ $t("generalInstructions.header") }}</h4>
      <LocalePicker
        :options="localeOptions"
        :currentLocale="currentLocale"
        @update:locale="handleLocaleChange"
      />
    </div>
    <div class="ml-11 mr-4">
      <ol>
        <li>{{ $t("generalInstructions.timerInfo") }}</li>
        <li>
          {{ $t("generalInstructions.paletteInfo") }}
          <span class="inline-flex items-baseline"
            ><BaseIcon
              name="hamburger"
              class="place-self-center w-4 h-4"
            ></BaseIcon
          ></span>
          {{ $t("generalInstructions.expandPalette") }}
        </li>
        <li v-if="!isOmrMode">
          {{ $t("generalInstructions.paletteSymbols") }}
          <div class="grid mx-2 md:mx-4 my-2">
            <div class="flex items-center my-2 md:mx-4">
              <Success></Success>
              <span class="ml-6 mr-6">{{ $t("generalInstructions.answered") }}</span>
            </div>
            <div class="flex items-center my-2 md:mx-4">
              <Error></Error>
              <span class="ml-6 mr-6" data-test="legend-notAnswered">{{ $t("generalInstructions.notAnswered") }}</span>
            </div>
            <div class="flex items-center my-2 md:mx-4">
              <Neutral></Neutral>
              <span class="ml-6 mr-6" data-test="legend-notVisited">{{ $t("generalInstructions.notVisited") }}</span>
            </div>
            <div class="flex items-center my-2 md:mx-4">
              <Review></Review>
              <span class="ml-6 mr-6" data-test="legend-markedForReview">{{ $t("generalInstructions.markedForReview") }}</span>
            </div>
          </div>
        </li>
      </ol>
    </div>
    <!-- Answering a question -->

    <h4 class="text-lg font-bold m-6">{{ $t("answeringQuestion.title") }}</h4>
    <div class="ml-11 mr-4">
      <ol>
        <li>
          {{ $t("answeringQuestion.procedureForMCQ") }}
          <ol class="ml-7 list-[lower-alpha]">
            <li>{{ $t("answeringQuestion.selectAnswer") }}</li>
            <li>{{ $t("answeringQuestion.deselectAnswer") }}</li>
            <li>{{ $t("answeringQuestion.changeAnswer") }}</li>
            <li v-if="!isOmrMode">{{ $t("answeringQuestion.saveAnswer") }}</li>
            <li v-if="!isOmrMode">{{ $t("answeringQuestion.reviewQuestion") }}</li>
          </ol>
        </li>
        <li v-if="!isOmrMode">{{ $t("answeringQuestion.changeAnsweredQuestion") }}</li>
        <li v-if="!isOmrMode">{{ $t("answeringQuestion.noteLanguage") }}</li>
      </ol>
    </div>
    <div class="mt-5 ml-6 mr-4 flex border-red-400 border-1 p-2" v-if="!isOmrMode">
      <div class="float-left text-red-400 pr-5 pl-3 text-xl font-bold">!</div>
      <div class="float-right pr-2">
        {{ $t("answeringQuestion.noteSaveAnswer") }}
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { computed, defineComponent, PropType, reactive } from "vue";
import BaseIcon from "./UI/Icons/BaseIcon.vue";
import Success from "./Questions/Palette/Success.vue";
import Error from "./Questions/Palette/Error.vue";
import Neutral from "./Questions/Palette/Neutral.vue";
import {
  quizTitleType,
  testFormat,
  questionSetPalette,
  TimeLimit,
} from "../types";
import LocalePicker from "./LocalePicker.vue";
import { useI18n } from "vue-i18n";
import Review from "./Questions/Palette/Review.vue";
export default defineComponent({
  name: "InstructionPage",
  components: {
    BaseIcon,
    Success,
    Error,
    Neutral,
    LocalePicker,
    Review
  },
  props: {
    /** narrow-panel sizing for the docked palette (see the template comment) */
    compact: {
      type: Boolean,
      default: false,
    },
    title: {
      type: [null, String] as PropType<quizTitleType>,
      required: true,
    },
    subject: {
      type: String,
      required: true,
    },
    maxQuestionsAllowedToAttempt: {
      type: Number,
      required: true,
    },
    maxMarks: {
      type: Number,
      required: true,
    },
    quizTimeLimit: {
      type: (Object as PropType<TimeLimit>) || null,
      default: null,
    },
    questionSetStates: {
      type: Array as PropType<questionSetPalette[]>,
      default: () => [],
    },
    testFormat: {
      type: [null, String] as PropType<testFormat>,
      default: null,
    },
    isOmrMode: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
    const { t, locale } = useI18n();
    const state = reactive({
      currentLocale: locale.value,
    });
    const isTestFST = computed(() => props.testFormat == "full_syllabus_test");
    /**
     * time_limit.max is in seconds; show whole minutes plus any leftover seconds
     * (e.g. 200 -> "3 minutes 20 seconds", not "3.3333333333333335 minutes")
     */
    const formattedDuration = computed(() => {
      const totalSeconds = Math.round(props.quizTimeLimit?.max || 0);
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;
      const unit = (value: number, name: string) => `${value} ${name}${value == 1 ? "" : "s"}`;
      if (seconds == 0) return unit(minutes, "minute");
      if (minutes == 0) return unit(seconds, "second");
      return `${unit(minutes, "minute")} ${unit(seconds, "second")}`;
    });

    // to extract the questionSetTitles from questionSets (eg. Physics - Section A)
    const questionSetTitles = computed(() => {
      return props.questionSetStates.map(
        (questionSetState) => questionSetState.title
      );
    });

    // to split the questionSetTitles from char "-" (eg. Physics)
    const subjectNames = computed(() => {
      const distinctComponents = new Set();

      questionSetTitles.value.forEach((title) => {
        if (title !== null) {
          const parts = title.split("-");
          if (parts.length === 2) {
            distinctComponents.add(parts[0].trim());
          }
        }
      });

      return Array.from(distinctComponents);
    });

    const testFormatMapping = new Map<string, string>([
      ["full_syllabus_test", "Full Syllabus Test"],
      ["major_test", "Major Test"],
      ["part_test", "Part Test"],
      ["chapter_test", "Chapter Test"],
      ["hiring_test", "Hiring Test"],
      ["evaluation_test", "Evaluation Test"],
      ["homework", "Homework"],
      ["mock_test", "Mock Test"],
      ["combined_chapter_test", "Combined Chapter Test"],
      ["questionnaire", "Questionnaire"]
    ]);

    // to split the questionSetTitles from char "-" (eg. Section A)
    const sectionNames = computed(() => {
      const distinctComponents = new Set();

      questionSetTitles.value.forEach((title) => {
        if (title !== null) {
          const parts = title.split("-");
          if (parts.length === 2) {
            distinctComponents.add(parts[1].trim());
          }
        }
      });

      return Array.from(distinctComponents);
    });
    const localeOptions = [
      { value: "en", label: "English" },
      { value: "hi", label: "Hindi" },
    ];
    const handleLocaleChange = (newLocale: any) => {
      state.currentLocale = newLocale;
      locale.value = newLocale;
      // Update vue-i18n locale here if needed
    };

    return {
      formattedDuration,
      isTestFST,
      questionSetTitles,
      subjectNames,
      sectionNames,
      testFormatMapping,
      localeOptions,
      currentLocale: computed(() => state.currentLocale),
      handleLocaleChange,
      t,
    };
  },
});
</script>

<style scoped>
/* Narrow-panel sizing for the docked palette. These override the page's margin / size
   utilities, which are tuned for a full-width instructions page. */
.instructions-compact {
  font-size: 0.875rem;
  line-height: 1.35rem;
}
.instructions-compact h4 {
  margin: 1.25rem 0 0.5rem;
  font-size: 1rem;
}
.instructions-compact > div.flex.justify-between {
  margin: 1.25rem 0 0.5rem;
}
.instructions-compact > div.flex.justify-between h4 {
  margin: 0;
}
.instructions-compact table {
  margin: 0.5rem 0;
  width: 100%;
}
.instructions-compact th,
.instructions-compact td {
  padding: 0.375rem 0.5rem;
}
.instructions-compact .ml-11 {
  margin-left: 1.25rem;
  margin-right: 0;
}
.instructions-compact p.ml-6,
.instructions-compact div.mt-5.ml-6 {
  margin-left: 0;
  margin-right: 0;
}
.instructions-compact li.ml-7 {
  margin-left: 1rem;
}
.instructions-compact div.ml-12 {
  margin-left: 1rem;
  margin-right: 0;
}
/* palette legend: small swatches, label right next to them */
.instructions-compact .grid.my-2 {
  margin-left: 0;
  margin-right: 0;
}
.instructions-compact .grid.my-2 > div {
  margin-left: 0;
  margin-right: 0;
}
.instructions-compact .grid.my-2 span.ml-6 {
  margin-left: 0.75rem;
  margin-right: 0;
}
.instructions-compact :deep([data-test="quizInProgressIcon"]) {
  width: 1.5rem;
  height: 1.5rem;
}
</style>
