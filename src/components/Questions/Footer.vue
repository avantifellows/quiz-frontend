<template>
  <!-- One very light grey bar (so the white ‹ › buttons stand out, as on main). Three groups spread across it, as on main: ‹ › on the left, Clear + Review in
       the middle, Save & Next (or Submit) on the right. Labels never wrap: below 360px they shorten
       ("Review", "Save ›"). In review mode ‹ and › move to the two ends. -->
  <div class="w-full bg-gray-100 border-t border-gray-200 z-50 place-self-end">
  <!-- the buttons spread across the whole page, under the docked palette too (as on Sashakt) -->
  <div
    class="flex w-full items-center justify-between gap-1.5 sm:gap-3 px-3 sm:px-6 py-2.5 sm:py-3"
  >
    <!-- previous / next: separate buttons, as on main -->
    <div
      class="flex gap-1.5 sm:gap-2"
      :class="[
        hasQuizEnded ? 'w-full justify-between' : 'flex-none',
        { hidden: isOmrMode },
      ]"
    >
      <!-- back button - assessment and homework -->
      <icon-button
        :iconConfig="previousQuestionButtonIconConfig"
        :buttonClass="navigationButtonClass"
        :isDisabled="isSessionAnswerRequestProcessing || !isPreviousButtonShown"
        ariaLabel="Previous Question"
        @click="goToPreviousQuestion"
        data-test="previousQuestionButton"
      ></icon-button>
      <!-- forward button - assessment always; homework / forms once the quiz has ended.
           Shown disabled on the last question instead of disappearing. -->
      <icon-button
        v-if="isQuizAssessment || hasQuizEnded"
        :iconConfig="nextQuestionButtonIconConfig"
        :buttonClass="navigationButtonClass"
        :isDisabled="isSessionAnswerRequestProcessing || !isNextButtonShown"
        ariaLabel="Next Question"
        @click="goToNextQuestion"
        data-test="nextQuestionButton"
      ></icon-button>
    </div>

    <!-- clear + mark for review - assessment -->
    <div
      v-if="isQuizAssessment && !hasQuizEnded"
      class="flex gap-1.5 sm:gap-3"
    >
      <icon-button
        :class="{
          hidden: isOmrMode
        }"
        :titleConfig="clearButtonTitleConfig"
        :buttonClass="clearButtonClass"
        :isDisabled="!isSubmitEnabled || isSessionAnswerRequestProcessing"
        @click="clearAnswer"
        data-test="clearButton"
      ></icon-button>

      <icon-button
        :class="{
          hidden: isOmrMode
        }"
        :titleConfig="markForReviewButtonTitleConfig"
        :buttonClass="markForReviewButtonClass"
        :isDisabled="isSessionAnswerRequestProcessing || isMarkedForReview"
        @click="toggleMarkForReview"
        data-test="markForReviewButton"
      ></icon-button>
    </div>

    <!-- save&next button - assessment-->
    <icon-button
      v-if="isQuizAssessment && !hasQuizEnded"
      :class="{
        hidden: isOmrMode
      }"
      :titleConfig="saveAndNextButtonTitleConfig"
      :iconConfig="saveAndNextButtonIconConfig"
      :buttonClass="saveAndNextButtonClass"
      :isDisabled="(!isAnswerSubmitted && !isSubmitEnabled) || isSessionAnswerRequestProcessing"
      @click="saveQuestionAndProceed"
      data-test="saveAndNextButton"
    ></icon-button>

    <!-- submit/continue button - homework and forms when quiz active-->
    <icon-button
      v-if="!isQuizAssessment && !hasQuizEnded"
      :titleConfig="submitButtonTitleConfig"
      :iconConfig="submitButtonIconConfig"
      :buttonClass="submitButtonClass"
      :isDisabled="(!isAnswerSubmitted && !isSubmitEnabled) || isSessionAnswerRequestProcessing"
      @click="submitQuestion"
      data-test="submitButton"
    ></icon-button>
  </div>
  </div>
</template>

<script lang="ts">
import IconButton from "../UI/Buttons/IconButton.vue";
import {
  IconButtonIconConfig,
  IconButtonTitleConfig,
  quizType,
} from "@/types";
import {
  defineComponent,
  ref,
  reactive,
  toRefs,
  computed,
  PropType,
  onMounted,
  onBeforeUnmount
} from "vue";

export default defineComponent({
  components: { IconButton },
  props: {
    isAnswerSubmitted: {
      default: false,
      type: Boolean,
    },
    isSubmitEnabled: {
      default: false,
      type: Boolean,
    },
    isMarkedForReview: {
      default: false,
      type: Boolean,
    },
    isPreviousButtonShown: {
      default: false,
      type: Boolean,
    },
    isNextButtonShown: {
      default: true,
      type: Boolean,
    },
    isSessionAnswerRequestProcessing: {
      type: Boolean,
      default: false
    },
    continueAfterAnswerSubmit: {
      type: Boolean,
      default: false
    },
    hasQuizEnded: {
      type: Boolean,
      default: false,
    },
    quizType: {
      type: String as PropType<quizType>,
      default: "homework",
    },
    isOmrMode: {
      default: false,
      type: Boolean,
    }
  },
  setup(props, context) {
    const isQuizAssessment = computed(() => props.quizType == "assessment" || props.quizType == "omr-assessment");
    const isFormQuiz = computed(() => props.quizType == "form");
    const isSmallScreen = ref(false);
    const updateScreenSize = () => {
      // same 640px switch as the layout classes (sm:), so labels and layout change together
      isSmallScreen.value = window.matchMedia("(max-width: 639px)").matches;
      isTinyScreen.value = window.matchMedia("(max-width: 359px)").matches;
    };
    const isTinyScreen = ref(false); // below 360px "Save & Next" becomes "Save ›" so nothing wraps
    const state = reactive({
      outlinedButtonClass:
        "flex-none h-11 px-2.5 bp-360:px-3 sm:px-[18px] rounded-[10px] border disabled:opacity-50 disabled:cursor-not-allowed",
      buttonTitleClass: "text-sm sm:text-base font-semibold whitespace-nowrap",
    });
    /** main's ‹ / › buttons: white with a grey chevron in tests, yellow in homework / forms */
    const isYellowNavigation = computed(() => !isQuizAssessment.value || isFormQuiz.value);
    const navigationButtonClass = computed(() => {
      const isWhite = !isYellowNavigation.value;
      return [
        "flex-none shadow-xl",
        isWhite
          ? "bg-white hover:bg-gray-100 rounded-lg sm:rounded-xl lg:rounded-2xl"
          : "bg-yellow-500 hover:bg-yellow-600 px-6 bp-500:px-8 rounded-2xl",
        props.hasQuizEnded
          // review mode: only ‹ and › on the bar, so main's exact size
          ? ["py-2 bp-500:py-4", { "px-4 bp-500:px-6": isWhite }]
          // during the test: as tall as the action buttons; narrower below 420px so the row fits at 360px
          : ["h-11", { "px-2.5 bp-420:px-4 bp-500:px-6": isWhite }],
      ];
    });
    const navigationIconClass = computed(() => [
      isYellowNavigation.value
        ? "text-yellow-800 h-6 w-4"
        : "text-gray-600 h-3 w-2 sm:h-5 sm:w-3 lg:h-6 lg:w-4",
      "fill-current",
    ]);
    const previousQuestionButtonIconConfig = computed(() => ({
      enabled: true,
      iconName: "right-arrow",
      iconClass: [...navigationIconClass.value, "transform -scale-x-100"], // mirror, not rotate: rotating moved it off-centre
    } as IconButtonIconConfig));
    const nextQuestionButtonIconConfig = computed(() => ({
      enabled: true,
      iconName: "right-arrow",
      iconClass: navigationIconClass.value,
    } as IconButtonIconConfig));
    const clearButtonClass = ref([
      state.outlinedButtonClass,
      "border-gray-300 bg-white hover:bg-gray-50",
    ]);
    const markForReviewButtonClass = ref([
      state.outlinedButtonClass,
      "border-violet-300 bg-violet-50 hover:bg-violet-100",
    ]);
    const saveAndNextButtonClass = ref([
      // the wide sizes start at md, not sm: with the long review label the row overflowed at 640px
      "relative flex-none md:min-w-[10rem] h-11 px-2.5 bp-360:px-3 md:px-[22px] rounded-[10px] gap-2",
      "bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed",
    ]);
    const clearButtonTitleConfig = ref({
      value: "Clear",
      class: [state.buttonTitleClass, "text-gray-700"],
    } as IconButtonTitleConfig);
    const markForReviewButtonTitleConfig = computed(() => ({
      value: isTinyScreen.value ? "Review" : isSmallScreen.value ? "Review >" : "Mark For Review & Next",
      class: [state.buttonTitleClass, "text-violet-500"],
    } as IconButtonTitleConfig));
    const saveAndNextButtonTitleConfig = computed(() => ({
      value: isTinyScreen.value ? "Save ›" : "Save & Next",
      // while saving, the label only turns transparent, so the button keeps its width
      class: [state.buttonTitleClass, "text-white", props.isSessionAnswerRequestProcessing ? "opacity-0 !ml-0" : ""],
    } as IconButtonTitleConfig));
    const saveAndNextButtonIconConfig = computed(() => {
      return {
        enabled: props.isSessionAnswerRequestProcessing,
        iconName: "spinner-solid",
        // laid over the label: beside it, the row overflowed at 360px
        iconClass: "absolute inset-0 m-auto animate-spin h-4 w-4 text-white",
      };
    });

    function submitQuestion() {
      if (isFormQuiz.value) {
        // for forms - auto-proceed after save like assessments
        context.emit("submit");
        // wait for processing to be done and answer to be submitted
        const checkProcessingDone = setInterval(() => {
          if (!props.isSessionAnswerRequestProcessing) {
            if (props.continueAfterAnswerSubmit) context.emit("continue");
            clearInterval(checkProcessingDone);
          }
        }, 100); // check every 100ms
      } else {
        // for homework
        if (props.isAnswerSubmitted && !isFormQuiz.value) context.emit("continue");
        else context.emit("submit");
      }
    }

    function clearAnswer() {
      context.emit("clear");
    }

    function toggleMarkForReview() {
      if (!props.isMarkedForReview) {
        context.emit("mark-for-review");
        // wait for processing to be done and answer to be submitted
        const checkProcessingDone = setInterval(() => {
          if (!props.isSessionAnswerRequestProcessing) {
            if (props.continueAfterAnswerSubmit) context.emit("continue");
            clearInterval(checkProcessingDone);
          }
        }, 100); // check every 100ms
      }
    }

    function goToPreviousQuestion() {
      context.emit("previous");
    }

    function goToNextQuestion() {
      context.emit("continue");
    }

    function saveQuestionAndProceed() {
      // for assessment
      context.emit("submit");
      // wait for processing to be done and answer to be submitted
      const checkProcessingDone = setInterval(() => {
        if (!props.isSessionAnswerRequestProcessing) {
          if (props.continueAfterAnswerSubmit) context.emit("continue");
          clearInterval(checkProcessingDone);
        }
      }, 100); // check every 100ms
    }

    const submitButtonTitleConfig = computed(() => {
      let buttonText = "Submit";
      if (isFormQuiz.value) {
        buttonText = "Save >";
      } else if (props.isAnswerSubmitted && !props.isSessionAnswerRequestProcessing) {
        buttonText = "Continue";
      }

      return {
        value: buttonText,
        class:
          "text-white text-sm sm:text-base font-semibold whitespace-nowrap",
      } as IconButtonTitleConfig;
    });

    const submitButtonIconConfig = computed(() => {
      return {
        enabled: props.isSessionAnswerRequestProcessing,
        iconName: "spinner-solid",
        iconClass: "animate-spin h-4 w-4 text-white",
      };
    });

    const submitButtonClass = computed(() => [
      {
        "bg-emerald-500 hover:bg-emerald-600 ring-emerald-500":
          !props.isAnswerSubmitted || isFormQuiz.value,
        "bg-primary hover:bg-primary-hover ring-primary":
          props.isAnswerSubmitted && !isFormQuiz.value,
      },
      "flex-1 min-w-0 max-w-[12rem] ml-auto sm:flex-none sm:max-w-none sm:min-w-[10rem] h-11 px-4 sm:px-[22px] rounded-[10px] gap-2 disabled:opacity-50 disabled:cursor-not-allowed",
    ]);

    // Setup listeners for screen size changes
    onMounted(() => {
      updateScreenSize();
      window.addEventListener("resize", updateScreenSize);
    });

    onBeforeUnmount(() => {
      window.removeEventListener("resize", updateScreenSize);
    });

    return {
      ...toRefs(state),
      previousQuestionButtonIconConfig,
      nextQuestionButtonIconConfig,
      navigationButtonClass,
      clearButtonClass,
      markForReviewButtonClass,
      saveAndNextButtonClass,
      clearButtonTitleConfig,
      markForReviewButtonTitleConfig,
      saveAndNextButtonTitleConfig,
      saveAndNextButtonIconConfig,
      submitQuestion,
      goToPreviousQuestion,
      goToNextQuestion,
      clearAnswer,
      toggleMarkForReview,
      saveQuestionAndProceed,
      submitButtonTitleConfig,
      submitButtonIconConfig,
      submitButtonClass,
      isQuizAssessment,
      isFormQuiz,
    };
  },
  emits: ["submit", "previous", "continue", "clear", "mark-for-review"],
});
</script>
