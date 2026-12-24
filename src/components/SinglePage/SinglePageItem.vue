<template>
  <div ref="mathJaxRoot" class="flex h-full">
    <!-- Full text mode layout -->
    <div v-if="showFullText" class="flex flex-col w-full max-w-4xl mx-auto p-6 my-4 bg-white shadow-sm" :class="{ 'border-b': true, 'md:border md:rounded-lg': true }">
      <!-- Question header with number and text -->
      <div class="mb-4">
        <!-- same as the one-question view (Body.vue): number in bold, type small and grey below;
             no section name (the section bar is just above) and no status chip -->
        <p
          class="m-0 text-base lg:text-lg font-bold text-gray-900 leading-tight"
          :class="{ 'mb-3': !showQuestionTypeLine }"
          data-test="question-header-text"
        >
          {{ questionHeaderText }}
        </p>
        <!-- not on forms: "Single Choice" adds nothing to a survey question -->
        <p v-if="showQuestionTypeLine" class="m-0 mt-1 mb-3 text-[13px] lg:text-sm text-gray-500" data-test="question-type">{{ questionTypeLabel }}</p>
        <div v-if="questionText" class="text-base md:text-lg mb-2 leading-relaxed whitespace-pre-wrap" v-lazy-images>
          <span v-html="questionText"></span>
          <span v-if="isRequiredQuestion" class="ml-1 text-red-600 font-bold" aria-label="Required question">*</span>
        </div>
      </div>
      <!-- Question image if present -->
      <div v-if="questionImage && questionImage.url" class="mb-4 flex justify-center">
        <img :src="questionImage.url" :alt="questionImage.alt_text || 'Question image'" class="max-h-96 object-contain border rounded-md" loading="lazy" decoding="async" />
      </div>
      <!-- Options/Answers section -->
      <div :class="orientationClass">
        <!-- option container for full text mode -->
        <div
          v-if="areOptionsVisible"
          class="flex"
          :class="answerContainerClass"
          data-test="optionContainer"
        >
          <ul class="w-full">
            <li class="list-none flex" :class="shouldShowOptionsHorizontally ? 'flex-row flex-wrap gap-3' : 'flex-col space-y-2'">
              <div
                v-for="(option, optionIndex) in options"
                :key="optionIndex"
                :class="[optionBackgroundClass(optionIndex), optionTextClass, shouldShowOptionsHorizontally ? 'flex-shrink-0' : '']"
                :data-test="`optionContainer-${optionIndex}`"
              >
                <!-- each option is defined here -->
                <label :class="labelClass(option)">
                  <input
                    :type="optionInputType"
                    :name="`option-${optionIndex}-${$props.currentQuestionIndex}`"
                    class="place-self-center text-primary focus:ring-0 disabled:cursor-not-allowed"
                    style="box-shadow: none; accent-color: #F78000"
                    @click="selectOption(optionIndex)"
                    :checked="isOptionMarked(optionIndex)"
                    :disabled="isAnswerDisabled"
                    :data-test="`optionSelector-${optionIndex}`"
                  />
                  <!-- Show full option text in full text mode without letter labels -->
                  <div
                    class="ml-2 h-full place-self-center text-base sm:text-lg"
                    :data-test="`option-${optionIndex}`"
                    v-html="option.text"
                    v-lazy-images
                  ></div>
                </label>
              </div>
            </li>
            <!-- free-text box for the "Other" (last) option of a single-choice-other question.
                 Kept outside the option cards (whose large text classes it would inherit) and
                 styled exactly like the subjective answer box, directly below "Other". -->
            <li
              v-if="isOtherOptionWithTextBox(otherOptionIndex)"
              class="list-none flex flex-col mt-2"
              data-test="otherTextContainer"
            >
              <Textarea
                v-model:value="otherText"
                class="px-1 w-full"
                :boxStyling="subjectiveAnswerBoxStyling"
                placeholder="Please specify"
                :isDisabled="isAnswerDisabled"
                :maxHeightLimit="250"
                data-test="otherText"
              ></Textarea>
            </li>
          </ul>
        </div>
        <!-- subjective question answer -->
        <div
          v-if="isQuestionTypeSubjective"
          class="flex flex-col"
          :class="answerContainerClass"
          data-test="subjectiveAnswerContainer"
        >
          <!-- input area for the answer -->
          <Textarea
            v-model:value="subjectiveAnswer"
            class="px-1 w-full"
            :boxStyling="subjectiveAnswerBoxStyling"
            placeholder="Enter your answer here"
            :isDisabled="isAnswerDisabled"
            :maxHeightLimit="250"
            @beforeinput="preventKeypressIfApplicable"
            data-test="subjectiveAnswer"
          ></Textarea>
          <!-- character limit -->
          <div
            class="flex items-end px-6 mt-2"
            v-if="hasCharLimit && !isAnswerSubmitted"
            data-test="charLimitContainer"
          >
            <p
              class="text-sm sm:text-base lg:text-lg font-bold"
              :class="maxCharLimitClass"
              data-test="charLimit"
            >
              {{ charactersLeft }}
            </p>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-1 text-lg mt-2"
            data-test="subjectiveCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Numerical question answer -->
        <div
          v-if="isQuestionTypeNumericalFloat || isQuestionTypeNumericalInteger"
          class="flex flex-col"
          :class="answerContainerClass"
          data-test="numericalAnswerContainer"
        >
          <!-- input area for the answer -->
          <Textarea
            v-model:value="numericalAnswer"
            class="px-1 w-full text-lg"
            :boxStyling="numericalAnswerBoxStyling"
            placeholder="Numbers only."
            :inputMode="getInputMode"
            :isDisabled="isAnswerDisabled"
            :maxHeightLimit="50"
            :sanitizeValue="sanitizeNumericalInput"
            @beforeinput="preventKeypressIfApplicable"
            data-test="numericalAnswer"
          ></Textarea>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-1 text-lg mt-2"
            data-test="numericalCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Matrix match answer -->
        <div
          v-if="isQuestionTypeMatrixMatch"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixMatchContainer"
        >
          <ul class="max-w-screen-md w-full">
            <li class="list-none space-y-1 flex flex-col">
              <!-- Create the matrix match table -->
              <table class="border-collapse border border-gray-200 mx-auto">
                <thead>
                  <tr>
                    <th></th>
                    <th
                      v-for="(column, columnIndex) in $props.matrixSize?.[1] ||
                      5"
                      :key="columnIndex"
                      class="border border-gray-200 text-center"
                    >
                      {{ getColumnLabel(columnIndex) }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in $props.matrixSize?.[0] || 4"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 text-center">
                      {{ "ABCD"[rowIndex] }}
                    </td>
                    <td
                      v-for="(column, columnIndex) in $props.matrixSize?.[1] ||
                      5"
                      :key="columnIndex"
                      class="border border-gray-200 text-center p-2"
                      :class="isAnswerDisabled ? '' : 'cursor-pointer'"
                      @click="
                        !isAnswerDisabled &&
                          selectOption(
                            convertMatrixMatchOptionToString(rowIndex, columnIndex)
                          )
                      "
                      :data-test="`matrixMatchSelector-${rowIndex}-${columnIndex}`"
                    >
                      <!-- div-based checkbox (multi-select): state-driven so the mark paints
                           reliably, unlike a native checkbox's :checked which desynced. -->
                      <div
                        class="flex justify-center"
                        :class="
                          optionBackgroundClass(
                            convertMatrixMatchOptionToString(rowIndex, columnIndex)
                          )
                        "
                      >
                        <span
                          class="flex h-4 w-4 items-center justify-center rounded border"
                          :class="[
                            isMatrixMatchOptionMarked(
                              convertMatrixMatchOptionToString(rowIndex, columnIndex)
                            )
                              ? 'border-primary bg-primary'
                              : 'border-gray-400',
                            isAnswerDisabled ? 'opacity-50' : '',
                          ]"
                        >
                          <svg
                            v-if="
                              isMatrixMatchOptionMarked(
                                convertMatrixMatchOptionToString(rowIndex, columnIndex)
                              )
                            "
                            class="h-3 w-3 text-white"
                            viewBox="0 0 12 12"
                            fill="none"
                          >
                            <path
                              d="M2.5 6.5L5 9L9.5 3.5"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </li>
          </ul>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixMatchCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Matrix rating answer -->
        <div
          v-if="isQuestionTypeMatrixRating"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixRatingContainer"
        >
          <div v-if="isSingleRowMatrixRating" class="w-full px-1 py-2 sm:px-2">
            <div class="mx-auto max-w-screen-sm">
              <div class="flex items-end justify-center gap-2 sm:gap-4">
                <span class="mb-1 w-[4.75rem] shrink-0 whitespace-nowrap text-right text-[11px] font-medium leading-snug text-gray-600 sm:w-32 sm:text-sm md:w-40" v-html="firstMatrixRatingLabel"></span>
                <div class="grid w-36 shrink-0 gap-1 sm:w-auto sm:flex-1 sm:gap-3" :style="matrixRatingGridStyle">
                  <div
                    v-for="(option, optionIndex) in options"
                    :key="`single-row-matrix-rating-${optionIndex}`"
                    class="flex min-w-0 flex-col items-center"
                    :class="isAnswerDisabled ? '' : 'cursor-pointer'"
                    @click="!isAnswerDisabled && selectMatrixOption(singleRowMatrixRatingKey, optionIndex)"
                    :data-test="`matrixRatingSelector-0-${optionIndex}`"
                  >
                    <div class="mb-2 text-sm font-semibold text-gray-700">
                      {{ optionIndex + 1 }}
                    </div>
                    <span
                      class="flex h-5 w-5 items-center justify-center rounded-full border"
                      :class="[
                        isMatrixRatingOptionSelected(singleRowMatrixRatingKey, optionIndex)
                          ? 'border-primary'
                          : 'border-gray-400',
                        isAnswerDisabled ? 'opacity-50' : '',
                      ]"
                    >
                      <span
                        v-if="isMatrixRatingOptionSelected(singleRowMatrixRatingKey, optionIndex)"
                        class="h-2.5 w-2.5 rounded-full bg-primary"
                      ></span>
                    </span>
                  </div>
                </div>
                <span class="mb-1 w-[4.75rem] shrink-0 whitespace-nowrap text-left text-[11px] font-medium leading-snug text-gray-600 sm:w-32 sm:text-sm md:w-40" v-html="lastMatrixRatingLabel"></span>
              </div>
            </div>
          </div>
          <div v-else class="max-w-screen-md w-full">
            <div class="hidden md:block overflow-x-auto">
              <table class="border-collapse border border-gray-200 mx-auto w-full table-fixed">
                <thead>
                  <tr>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words"></th>
                    <th
                      v-for="(option, optionIndex) in options"
                      :key="optionIndex"
                      class="border border-gray-200 p-2 bg-gray-50 text-sm text-center align-top whitespace-normal break-words"
                    >
                      <span v-html="option.text"></span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in matrixRows"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 p-2 font-medium align-top whitespace-normal break-words">
                      {{ row }}
                    </td>
                    <!-- The whole cell is the click target (and carries the data-test), so a
                         click anywhere in it selects. The dot is a plain div driven by the
                         boolean state: a native radio's :checked desynced from Vue's state
                         (the state updated but the dot didn't paint until a second click). -->
                    <td
                      v-for="(option, optionIndex) in options"
                      :key="optionIndex"
                      class="border border-gray-200 p-2 align-top"
                      :class="isAnswerDisabled ? '' : 'cursor-pointer'"
                      @click="!isAnswerDisabled && selectMatrixOption(row, optionIndex)"
                      :data-test="`matrixRatingSelector-${rowIndex}-${optionIndex}`"
                    >
                      <div class="flex justify-center">
                        <span
                          class="flex h-4 w-4 items-center justify-center rounded-full border"
                          :class="[
                            isMatrixRatingOptionSelected(row, optionIndex)
                              ? 'border-primary'
                              : 'border-gray-400',
                            isAnswerDisabled ? 'opacity-50' : '',
                          ]"
                        >
                          <span
                            v-if="isMatrixRatingOptionSelected(row, optionIndex)"
                            class="h-2 w-2 rounded-full bg-primary"
                          ></span>
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="md:hidden space-y-4">
              <div
                v-for="(row, rowIndex) in matrixRows"
                :key="`mobile-matrix-rating-${rowIndex}`"
                class="border border-gray-200 rounded-lg bg-white shadow-sm p-3"
              >
                <p class="font-medium text-sm break-words">
                  {{ row }}
                </p>
                <div class="mt-3 space-y-2">
                  <div
                    v-for="(option, optionIndex) in options"
                    :key="`mobile-matrix-rating-${rowIndex}-${optionIndex}`"
                    class="flex items-start gap-2"
                    :class="isAnswerDisabled ? '' : 'cursor-pointer'"
                    @click="!isAnswerDisabled && selectMatrixOption(row, optionIndex)"
                    :data-test="`matrixRatingSelector-${rowIndex}-${optionIndex}`"
                  >
                    <span
                      class="mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border"
                      :class="[
                        isMatrixRatingOptionSelected(row, optionIndex)
                          ? 'border-primary'
                          : 'border-gray-400',
                        isAnswerDisabled ? 'opacity-50' : '',
                      ]"
                    >
                      <span
                        v-if="isMatrixRatingOptionSelected(row, optionIndex)"
                        class="h-2 w-2 rounded-full bg-primary"
                      ></span>
                    </span>
                    <span class="text-sm leading-relaxed break-words" v-html="option.text"></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixRatingCorrectAnswer"
          >
            Correct Answer: {{ JSON.stringify(correctAnswer) }}
          </div>
        </div>
        <!-- Matrix numerical answer -->
        <div
          v-if="isQuestionTypeMatrixNumerical"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixNumericalContainer"
        >
          <div class="max-w-screen-md w-full">
            <div class="hidden md:block overflow-x-auto">
              <table class="border-collapse border border-gray-200 mx-auto w-full table-fixed">
                <thead>
                  <tr>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Item
                    </th>
                    <th class="border border-gray-200 text-center p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in matrixRows"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 p-2 font-medium align-top whitespace-normal break-words">
                      {{ row }}
                    </td>
                    <td class="border border-gray-200 p-2 whitespace-normal break-words">
                      <input
                        type="number"
                        inputmode="numeric"
                        pattern="[0-9]*"
                        min="0"
                        max="100"
                        maxlength="3"
                        :placeholder="`Enter value for ${row}`"
                        class="w-full px-2 py-1 border rounded text-center focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        :disabled="isAnswerDisabled"
                        :value="getMatrixNumericalValue(row)"
                        @input="updateMatrixNumericalValue(row, $event)"
                        @keypress="validateMatrixNumericalInput"
                        :data-test="`matrixNumericalInput-${rowIndex}`"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="md:hidden space-y-4">
              <div
                v-for="(row, rowIndex) in matrixRows"
                :key="`mobile-matrix-numerical-${rowIndex}`"
                class="border border-gray-200 rounded-lg bg-white shadow-sm p-3"
              >
                <p class="font-medium text-sm break-words">
                  {{ row }}
                </p>
                <input
                  type="number"
                  inputmode="numeric"
                  pattern="[0-9]*"
                  min="0"
                  max="100"
                  maxlength="3"
                  :placeholder="`Enter value for ${row}`"
                  class="mt-2 w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  :disabled="isAnswerDisabled"
                  :value="getMatrixNumericalValue(row)"
                  @input="updateMatrixNumericalValue(row, $event)"
                  @keypress="validateMatrixNumericalInput"
                  :data-test="`matrixNumericalInput-${rowIndex}`"
                />
              </div>
            </div>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixNumericalCorrectAnswer"
          >
            Correct Answer: {{ JSON.stringify(correctAnswer) }}
          </div>
        </div>
        <!-- Matrix subjective answer -->
        <div
          v-if="isQuestionTypeMatrixSubjective"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixSubjectiveContainer"
        >
          <div class="max-w-screen-md w-full">
            <div class="hidden md:block overflow-x-auto">
              <table class="border-collapse border border-gray-200 mx-auto w-full table-fixed">
                <thead>
                  <tr>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Item
                    </th>
                    <th class="border border-gray-200 text-left p-2 bg-gray-50 align-top whitespace-normal break-words">
                      Response
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in matrixRows"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 p-2 font-medium align-top whitespace-normal break-words">
                      {{ row }}
                    </td>
                    <td class="border border-gray-200 p-2 align-top whitespace-normal break-words">
                      <textarea
                        rows="2"
                        :placeholder="`Enter response for ${row}`"
                        class="w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100"
                        :disabled="isAnswerDisabled"
                        :value="getMatrixSubjectiveValue(row)"
                        @input="updateMatrixSubjectiveValue(row, $event)"
                        :data-test="`matrixSubjectiveInput-${rowIndex}`"
                      ></textarea>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="md:hidden space-y-4">
              <div
                v-for="(row, rowIndex) in matrixRows"
                :key="`mobile-matrix-subjective-${rowIndex}`"
                class="border border-gray-200 rounded-lg bg-white shadow-sm p-3"
              >
                <p class="font-medium text-sm break-words">
                  {{ row }}
                </p>
                <textarea
                  rows="3"
                  :placeholder="`Enter response for ${row}`"
                  class="mt-2 w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100"
                  :disabled="isAnswerDisabled"
                  :value="getMatrixSubjectiveValue(row)"
                  @input="updateMatrixSubjectiveValue(row, $event)"
                  :data-test="`matrixSubjectiveInput-${rowIndex}`"
                ></textarea>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- difficulty badge (always shown when present) for full text mode -->
      <div v-if="showFullText && hasQuizEnded && $props.difficulty" class="mx-6 py-2">
        <span class="text-lg font-bold mb-2 inline-block mr-2">Difficulty:</span>
        <span :class="$props.difficultyBadgeClass" data-test="difficulty-badge">{{ $props.difficulty }}</span>
      </div>
      <!-- Solution container for full text mode -->
      <div
        v-if="showFullText && ((!isQuizAssessment && isAnswerSubmitted) || hasQuizEnded) && displaySolution && isSolutionTextPresent"
        class="mx-6 py-4"
      >
        <p class="text-lg font-bold">Solution:</p>
        <p
          class="p-2 text-base md:text-lg whitespace-pre-wrap"
          data-test="solution-text"
          v-html="solutionText"
          v-lazy-images
        ></p>
      </div>
    </div>

    <!-- Bubble/OMR mode layout (original) -->
    <div v-else class="flex flex-row w-full">
      <!-- question number; a fixed-width column on wider screens so it sits next to its options -->
      <div class="basis-3/12 md:basis-auto md:w-28 md:shrink-0">
        <p
          :class="omrQuestionLabelClass"
          data-test="question-header-text"
          v-html="questionHeaderText"
        ></p>
      </div>
      <div :class="orientationClass">
        <!-- option container -->
        <div
          v-if="areOptionsVisible"
          class="flex"
          :class="answerContainerClass"
          data-test="optionContainer"
        >
          <ul class="w-full">
            <li class="list-none flex flex-row">
              <div
                v-for="(option, optionIndex) in options"
                :key="optionIndex"
                :class="[optionBackgroundClass(optionIndex), optionTextClass]"
                :data-test="`optionContainer-${optionIndex}`"
              >
                <!-- each option is defined here -->
                <!-- adding <label> so that touch input is just not limited to the radio/checkbox button -->
                <label :class="labelClass(option)">
                  <!-- understand the meaning of the attributes here:
                    https://www.w3schools.com/tags/att_input_type_radio.asp -->

                  <!-- radio button rely on names to decide what gets to be checked -->
                  <!-- so ensure unique names for all radio buttons -->
                  <input
                    :type="optionInputType"
                    :name="`option-${optionIndex}-${$props.currentQuestionIndex}`"
                    class="place-self-center text-primary focus:ring-0 disabled:cursor-not-allowed"
                    style="box-shadow: none; accent-color: #F78000"
                    @click="selectOption(optionIndex)"
                    :checked="isOptionMarked(optionIndex)"
                    :disabled="isAnswerDisabled"
                    :data-test="`optionSelector-${optionIndex}`"
                  />
                  <!-- assuming max 12 options  -->
                  <div
                    v-html="'ABCDEFGHIJKL'.split('')[optionIndex]"
                    class="ml-2 h-full place-self-center text-base sm:text-lg"
                    :data-test="`option-${optionIndex}`"
                  ></div>
                </label>
              </div>
            </li>
          </ul>
        </div>
        <!-- subjective question answer -->
        <div
          v-if="isQuestionTypeSubjective"
          class="flex flex-col"
          :class="answerContainerClass"
          data-test="subjectiveAnswerContainer"
        >
          <!-- input area for the answer -->
          <Textarea
            v-model:value="subjectiveAnswer"
            class="px-1 w-full"
            :boxStyling="subjectiveAnswerBoxStyling"
            placeholder="Enter your answer here"
            :isDisabled="isAnswerDisabled"
            :maxHeightLimit="250"
            @beforeinput="preventKeypressIfApplicable"
            data-test="subjectiveAnswer"
          ></Textarea>
          <!-- character limit -->
          <div
            class="flex items-end px-6 mt-2"
            v-if="hasCharLimit && !isAnswerSubmitted"
            data-test="charLimitContainer"
          >
            <p
              class="text-sm sm:text-base lg:text-lg font-bold"
              :class="maxCharLimitClass"
              data-test="charLimit"
            >
              {{ charactersLeft }}
            </p>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-1 text-lg mt-2"
            data-test="subjectiveCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Numerical question answer -->
        <div
          v-if="isQuestionTypeNumericalFloat || isQuestionTypeNumericalInteger"
          class="flex flex-col"
          :class="answerContainerClass"
          data-test="numericalAnswerContainer"
        >
          <!-- input area for the answer -->
          <Textarea
            v-model:value="numericalAnswer"
            class="px-1 w-full text-lg"
            :boxStyling="numericalAnswerBoxStyling"
            placeholder="Numbers only."
            :inputMode="getInputMode"
            :isDisabled="isAnswerDisabled"
            :maxHeightLimit="50"
            :sanitizeValue="sanitizeNumericalInput"
            @beforeinput="preventKeypressIfApplicable"
            data-test="numericalAnswer"
          ></Textarea>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-1 text-lg mt-2"
            data-test="numericalCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Matrix match answer -->
        <div
          v-if="isQuestionTypeMatrixMatch"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixMatchContainer"
        >
          <ul class="max-w-screen-md w-full">
            <li class="list-none space-y-1 flex flex-col">
              <!-- Create the matrix match table -->
              <table class="border-collapse border border-gray-200 mx-auto">
                <thead>
                  <tr>
                    <th></th>
                    <th
                      v-for="(column, columnIndex) in $props.matrixSize?.[1] ||
                      5"
                      :key="columnIndex"
                      class="border border-gray-200 text-center"
                    >
                      {{ getColumnLabel(columnIndex) }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(row, rowIndex) in $props.matrixSize?.[0] || 4"
                    :key="rowIndex"
                  >
                    <td class="border border-gray-200 text-center">
                      {{ "ABCD"[rowIndex] }}
                    </td>
                    <td
                      v-for="(column, columnIndex) in $props.matrixSize?.[1] ||
                      5"
                      :key="columnIndex"
                      class="border border-gray-200 text-center p-2"
                      :class="isAnswerDisabled ? '' : 'cursor-pointer'"
                      @click="
                        !isAnswerDisabled &&
                          selectOption(
                            convertMatrixMatchOptionToString(rowIndex, columnIndex)
                          )
                      "
                      :data-test="`matrixMatchSelector-${rowIndex}-${columnIndex}`"
                    >
                      <!-- div-based checkbox (multi-select): state-driven so the mark paints
                           reliably, unlike a native checkbox's :checked which desynced. -->
                      <div
                        class="flex justify-center"
                        :class="
                          optionBackgroundClass(
                            convertMatrixMatchOptionToString(rowIndex, columnIndex)
                          )
                        "
                      >
                        <span
                          class="flex h-4 w-4 items-center justify-center rounded border"
                          :class="[
                            isMatrixMatchOptionMarked(
                              convertMatrixMatchOptionToString(rowIndex, columnIndex)
                            )
                              ? 'border-primary bg-primary'
                              : 'border-gray-400',
                            isAnswerDisabled ? 'opacity-50' : '',
                          ]"
                        >
                          <svg
                            v-if="
                              isMatrixMatchOptionMarked(
                                convertMatrixMatchOptionToString(rowIndex, columnIndex)
                              )
                            "
                            class="h-3 w-3 text-white"
                            viewBox="0 0 12 12"
                            fill="none"
                          >
                            <path
                              d="M2.5 6.5L5 9L9.5 3.5"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                        </span>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </li>
          </ul>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixMatchCorrectAnswer"
          >
            Correct Answer: {{ correctAnswer }}
          </div>
        </div>
        <!-- Matrix rating answer -->
        <div
          v-if="isQuestionTypeMatrixRating"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixRatingContainer"
        >
          <div v-if="isSingleRowMatrixRating" class="w-full px-1 py-2 sm:px-2">
            <div class="mx-auto max-w-screen-sm">
              <div class="flex items-end justify-center gap-2 sm:gap-4">
                <span class="mb-1 w-[4.75rem] shrink-0 whitespace-nowrap text-right text-[11px] font-medium leading-snug text-gray-600 sm:w-32 sm:text-sm md:w-40" v-html="firstMatrixRatingLabel"></span>
                <div class="grid w-36 shrink-0 gap-1 sm:w-auto sm:flex-1 sm:gap-3" :style="matrixRatingGridStyle">
                  <div
                    v-for="(option, optionIndex) in options"
                    :key="`bubble-single-row-matrix-rating-${optionIndex}`"
                    class="flex min-w-0 flex-col items-center"
                  >
                    <div class="mb-2 text-sm font-semibold text-gray-700">
                      {{ optionIndex + 1 }}
                    </div>
                    <input
                      type="radio"
                      :name="`matrix-rating-single-${currentQuestionIndex}`"
                      :value="optionIndex"
                      class="h-5 w-5 text-primary focus:ring-0 disabled:cursor-not-allowed"
                      :disabled="isAnswerDisabled"
                      style="box-shadow: none"
                      @click="selectMatrixOption(singleRowMatrixRatingKey, optionIndex)"
                      :checked="isMatrixRatingOptionSelected(singleRowMatrixRatingKey, optionIndex)"
                      :data-test="`matrixRatingSelector-0-${optionIndex}`"
                    />
                  </div>
                </div>
                <span class="mb-1 w-[4.75rem] shrink-0 whitespace-nowrap text-left text-[11px] font-medium leading-snug text-gray-600 sm:w-32 sm:text-sm md:w-40" v-html="lastMatrixRatingLabel"></span>
              </div>
            </div>
          </div>
          <div v-else class="max-w-screen-md w-full">
            <table class="border-collapse border border-gray-200 mx-auto w-full">
              <thead>
                <tr>
                  <th class="border border-gray-200 text-left p-2 bg-gray-50">Item</th>
                  <th
                    v-for="(option, optionIndex) in options"
                    :key="optionIndex"
                    class="border border-gray-200 text-center p-2 bg-gray-50 text-sm"
                  >
                    {{ option.text }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, rowIndex) in matrixRows"
                  :key="rowIndex"
                >
                  <td class="border border-gray-200 p-2 font-medium">
                    {{ row }}
                  </td>
                  <td
                    v-for="(option, optionIndex) in options"
                    :key="optionIndex"
                    class="border border-gray-200 text-center p-2"
                  >
                    <input
                      type="radio"
                      :name="`matrix-rating-${rowIndex}-${currentQuestionIndex}`"
                      :value="optionIndex"
                      class="text-primary focus:ring-0 disabled:cursor-not-allowed"
                      :disabled="isAnswerDisabled"
                      style="box-shadow: none"
                      @click="selectMatrixOption(row, optionIndex)"
                      :checked="isMatrixRatingOptionSelected(row, optionIndex)"
                      :data-test="`matrixRatingSelector-${rowIndex}-${optionIndex}`"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixRatingCorrectAnswer"
          >
            Correct Answer: {{ JSON.stringify(correctAnswer) }}
          </div>
        </div>
        <!-- Matrix numerical answer -->
        <div
          v-if="isQuestionTypeMatrixNumerical"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixNumericalContainer"
        >
          <div class="max-w-screen-md w-full">
            <table class="border-collapse border border-gray-200 mx-auto w-full">
              <thead>
                <tr>
                  <th class="border border-gray-200 text-left p-2 bg-gray-50">Item</th>
                  <th class="border border-gray-200 text-center p-2 bg-gray-50">Value</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, rowIndex) in matrixRows"
                  :key="rowIndex"
                >
                  <td class="border border-gray-200 p-2 font-medium whitespace-nowrap">
                    {{ row }}
                  </td>
                  <td class="border border-gray-200 text-center p-2">
                    <input
                      type="number"
                      inputmode="numeric"
                      pattern="[0-9]*"
                      min="0"
                      max="100"
                      maxlength="3"
                      :placeholder="`Enter value for ${row}`"
                      class="w-full px-2 py-1 border rounded text-center focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      :disabled="isAnswerDisabled"
                      :value="getMatrixNumericalValue(row)"
                      @input="updateMatrixNumericalValue(row, $event)"
                      @keypress="validateMatrixNumericalInput"
                      :data-test="`matrixNumericalInput-${rowIndex}`"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <!-- answer display -->
          <div
            v-if="hasQuizEnded && !isFormQuiz"
            class="px-2 text-lg mt-2"
            data-test="matrixNumericalCorrectAnswer"
          >
            Correct Answer: {{ JSON.stringify(correctAnswer) }}
          </div>
        </div>
        <!-- Matrix subjective answer -->
        <div
          v-if="isQuestionTypeMatrixSubjective"
          class="flex flex-col items-center"
          :class="answerContainerClass"
          data-test="matrixSubjectiveContainer"
        >
          <div class="max-w-screen-md w-full">
            <table class="border-collapse border border-gray-200 mx-auto w-full">
              <thead>
                <tr>
                  <th class="border border-gray-200 text-left p-2 bg-gray-50">Item</th>
                  <th class="border border-gray-200 text-left p-2 bg-gray-50">Response</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, rowIndex) in matrixRows"
                  :key="rowIndex"
                >
                  <td class="border border-gray-200 p-2 font-medium whitespace-nowrap">
                    {{ row }}
                  </td>
                  <td class="border border-gray-200 p-2">
                    <textarea
                      rows="2"
                      :placeholder="`Enter response for ${row}`"
                      class="w-full px-2 py-1 border rounded focus:border-primary focus:ring-primary disabled:cursor-not-allowed disabled:bg-gray-100"
                      :disabled="isAnswerDisabled"
                      :value="getMatrixSubjectiveValue(row)"
                      @input="updateMatrixSubjectiveValue(row, $event)"
                      :data-test="`matrixSubjectiveInput-${rowIndex}`"
                    ></textarea>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import Textarea from "../UI/Text/Textarea.vue";
import {
  defineComponent,
  reactive,
  toRefs,
  computed,
  watch,
  PropType,
  onMounted,
  onUpdated,
  ref,
} from "vue";

import { quizType, questionType, DraftResponse, OtherOptionAnswer } from "@/types"
import {
  answerOptionIndices,
  isMinusSignMisplaced,
  numericalAnswerValue,
  questionTypeLabelFor,
  sanitizeNumericalAnswer,
} from "@/services/Functional/Utilities";
import { lazyLoadImages } from "@/directives/lazyLoadImages";
import { queueMathJaxTypeset } from "@/services/Functional/MathJax";

const MAX_LENGTH_NUMERICAL_CHARACTERS: number = 10; // max length of characters in numerical answer textbox

const clonedeep = require("lodash.clonedeep");

export default defineComponent({
  name: "SinglePageItem",
  components: {
    Textarea,
  },
  directives: {
    'lazy-images': lazyLoadImages,
  },
  props: {
    options: {
      default: () => [],
      type: Array,
    },
    correctAnswer: {
      default: null,
      type: [String, Number, Array, Object],
    },
    /** submitted answer -- used to initialize omr-item's draft answer when quiz is resumed */
    submittedAnswer: {
      default: null,
      type: [String, Number, Array, Object],
    },
    questionType: {
      default: questionType.SINGLE_CHOICE,
      type: String as PropType<questionType>,
    },
    /** the character limit to be used if present */
    maxCharLimit: {
      default: -1,
      type: Number,
    },
    /** matrix size for matrix match question */
    matrixSize: {
      default: () => [4, 5],
      type: Array,
    },
    /** matrix rows for matrix rating/numerical questions */
    matrixRows: {
      default: () => [],
      type: Array,
    },
    /** data of the image to be shown on a question. Contains URL and alt_text */
    isPortrait: {
      default: false,
      type: Boolean,
    },
    isGradedQuestion: {
      default: true,
      type: Boolean,
    },
    quizType: {
      type: String as PropType<quizType>,
      default: "homework",
    },
    hasQuizEnded: {
      type: Boolean,
      default: false,
    },
    /** whether the user has attempted all available questions
     * based on question set's optional limit
     */
    isQuestionDisabled: {
      type: Boolean,
      default: false,
    },
    currentQuestionIndex: {
      type: Number,
      default: 0,
    },
    /** number shown in the header, e.g. "2a"; defaults to position + 1 */
    questionLabel: {
      type: String,
      default: null,
    },
    showFullText: {
      type: Boolean,
      default: false,
    },
    questionText: {
      type: String,
      default: "",
    },
    questionImage: {
      type: Object,
      default: null,
    },
    solutionText: {
      type: String,
      default: "",
    },
    displaySolution: {
      type: Boolean,
      default: true,
    },
    difficulty: {
      type: String,
      default: null,
    },
    difficultyBadgeClass: {
      type: String,
      default: null,
    },
    isRequiredQuestion: {
      type: Boolean,
      default: false,
    },
  },
  setup(props, context) {
    const mathJaxRoot = ref<HTMLElement | null>(null);
    const isQuizAssessment = computed(
      () => props.quizType == "assessment" || props.quizType == "omr-assessment"
    );
    const isFormQuiz = computed(() => props.quizType == "form");
    const state = reactive({
      questionTypesWithOptions: new Set([
        questionType.SINGLE_CHOICE,
        questionType.SINGLE_CHOICE_OTHER,
        questionType.MULTI_CHOICE,
      ]),
      draftAnswer: props.submittedAnswer as DraftResponse, // answer for the current question
      // text typed for the "Other" option of a single-choice-other question
      otherText:
        props.questionType == questionType.SINGLE_CHOICE_OTHER
          ? (props.submittedAnswer as OtherOptionAnswer | null)?.other_text ?? ""
          : "",
      nonGradedAnswerClass: "bg-gray-200",
      correctOptionClass: "text-white bg-green-500 border rounded-md",
      skippedCorrectOptionClass: "border-4 border-green-500 rounded-md",
      wrongOptionClass: "text-white bg-red-500 border rounded-md",
      disabledOptionClass: "bg-gray-200",
      questionHeaderTextClass:
        "text-lg md:text-xl lg:text-2xl mx-2 md:mx-10 py-6 text-center leading-tight whitespace-pre-wrap",
      // OMR rows: the label sits right next to its options on wider screens
      omrQuestionLabelClass:
        "text-base lg:text-lg font-bold text-gray-900 mx-2 py-6 text-center md:text-right leading-tight whitespace-pre-wrap",
      questionTextClass:
        "text-lg md:text-xl lg:text-2xl mx-4 mt-6 m-2 font-bold leading-tight whitespace-pre-wrap",
      optionTextClass:
        "p-2 text-lg md:text-xl lg:text-2xl border rounded-md mx-2 whitespace-pre-wrap",
      subjectiveAnswer: null as string | null, // holds the answer to the subjective question
      numericalAnswer: null as number | null, // holds the answer to the numerical question
    });

    /**
     * returns the background class for an option
     *
     * handles the 4 different cases:
     * - the given option has not been selected
     * - question is graded and given option is the right answer
     * - question is graded and given option is the wrong answer
     * - question is non-graded and the given option has been selected
     * @param {Number} optionIndex - index of the option
     */
    function optionBackgroundClass(answer: number | string) {
      // for omr-mode, when answer is disabled, gray the option box
      if (isAnswerDisabled.value && !props.hasQuizEnded) {
        return state.disabledOptionClass;
      }
      if (
        (!isAnswerSubmitted.value && !props.hasQuizEnded) || // before quiz has ended, if answer isn't submitted
        props.correctAnswer == null || // answers not hydrated yet (e.g. a re-render just after end) — nothing to colour
        typeof props.correctAnswer == "string" || // check for typescript
        typeof state.draftAnswer == "string" || // check for typescript
        typeof props.correctAnswer == "number" || // check for typescript
        typeof state.draftAnswer == "number" // check for typescript
      ) {
        return;
      }
      if (
        (!isQuizAssessment.value || props.hasQuizEnded) && // display colors if its a homework or if its assessment and quiz ended
        props.isGradedQuestion &&
        props.correctAnswer.indexOf(answer) != -1
      ) {
        if (isOptionMarked(answer as number)) {
          // if both correct and submitted option
          return state.correctOptionClass;
        }
        // if correct but not in submitted option
        return state.skippedCorrectOptionClass;
      }
      if (
        (!isQuizAssessment.value || props.hasQuizEnded) &&
        isOptionMarked(answer as number)
      ) {
        if (!props.isGradedQuestion) return state.nonGradedAnswerClass;
        return state.wrongOptionClass;
      }
    }

    // whether the given option index should be marked selected
    function isOptionMarked(optionIndex: number) {
      return answerOptionIndices(state.draftAnswer, props.questionType).includes(
        optionIndex
      );
    }

    // index of the "Other" option of a single-choice-other question (always the last)
    // (options can arrive as null, e.g. for questions whose details were trimmed)
    const otherOptionIndex = computed(() => (props.options || []).length - 1);

    // whether to show the free-text box under this option: the "Other" option is selected
    function isOtherOptionWithTextBox(optionIndex: number) {
      return (
        isQuestionTypeSingleChoiceOther.value &&
        optionIndex == otherOptionIndex.value &&
        isOptionMarked(optionIndex)
      );
    }

    function getRowLabel(rowIndex: number) {
      return "ABCDEFGHIJ"[rowIndex]; // assume max rows = 10
    }

    function getColumnLabel(columnIndex: number) {
      return "PQRSTUVWXYZ"[columnIndex]; // assume max cols = 11
    }

    function convertMatrixMatchOptionToString(
      rowIndex: number,
      columnIndex: number
    ) {
      const rowLetter = getRowLabel(rowIndex);
      const colLetter = getColumnLabel(columnIndex);
      return rowLetter + colLetter;
    }

    function isMatrixMatchOptionMarked(matrixMatchAnswer: string) {
      return (
        state.draftAnswer != null &&
        typeof state.draftAnswer != "string" &&
        typeof state.draftAnswer != "number" &&
        (state.draftAnswer as (string | number)[]).indexOf(matrixMatchAnswer) !=
          -1
      );
    }

    /**
     * triggered upon selecting an option
     */
    function selectOption(answer: number | string) {
      if (isQuestionTypeSingleChoice.value) {
        // for MCQ, simply set the option as the current response
        let currentResponse = clonedeep(state.draftAnswer);
        if (
          currentResponse != null &&
          Array.isArray(currentResponse) &&
          currentResponse[0] == answer
        ) {
          // if user has selected same radio button again
          currentResponse = null;
        } else {
          currentResponse = [answer];
        }
        state.draftAnswer = currentResponse;
      }

      if (isQuestionTypeSingleChoiceOther.value) {
        // same as single choice, but the answer is {selected, other_text}; picking the
        // same option again clears it, and any change starts the "Other" text afresh
        state.draftAnswer = isOptionMarked(answer as number)
          ? null
          : { selected: [answer as number], other_text: null };
        state.otherText = "";
      }

      if (isQuestionTypeMultiChoice.value || isQuestionTypeMatrixMatch.value) {
        if (state.draftAnswer == null) {
          state.draftAnswer = [];
        }

        // if the selection option was already in the response
        // remove it from the response (uncheck it); otherwise add it (check it)
        // lodash clonedeep clones the array (which may contain any complex object; responses here)
        // not cloning the array leads to update:responses -> changing currentResponse value
        let currentResponse = clonedeep(state.draftAnswer);
        if (Array.isArray(currentResponse)) {
          const optionPositionInResponse = currentResponse.indexOf(answer);
          if (optionPositionInResponse != -1) {
            currentResponse.splice(optionPositionInResponse, 1);
            if (currentResponse.length == 0) {
              // if all options unselected, set answer to null
              currentResponse = null;
            }
          } else {
            currentResponse.push(answer);
            currentResponse.sort();
          }
        }
        state.draftAnswer = currentResponse;
      }

      context.emit(
        "option-selected",
        state.draftAnswer,
        props.currentQuestionIndex
      );
    }

    function matrixRatingAnswerKey(row: string) {
      return row && row.trim() ? row : "__default__";
    }

    function selectMatrixOption(row: string, optionIndex: number) {
      const existing = (state.draftAnswer as Record<string, number>) || {};
      // Assign a NEW object (not a mutation of the same reference) so the radios' :checked
      // bindings re-render reliably. Mutating in place left the native radios' DOM state and
      // Vue's :checked out of sync, which showed as "blank, then selects only on a 2nd click".
      state.draftAnswer = {
        ...existing,
        [matrixRatingAnswerKey(row)]: optionIndex,
      };
      context.emit(
        "matrix-option-selected",
        state.draftAnswer,
        props.currentQuestionIndex
      );
    }

    function isMatrixRatingOptionSelected(row: string, optionIndex: number) {
      if (state.draftAnswer && typeof state.draftAnswer === 'object' && !Array.isArray(state.draftAnswer)) {
        return (state.draftAnswer as Record<string, number>)[matrixRatingAnswerKey(row)] === optionIndex;
      }
      return false;
    }

    function getMatrixNumericalValue(row: string) {
      if (state.draftAnswer && typeof state.draftAnswer === 'object' && !Array.isArray(state.draftAnswer)) {
        const matrixData = state.draftAnswer as Record<string, string | number>;
        return String(matrixData[row] || '');
      }
      return '';
    }

    function getMatrixSubjectiveValue(row: string) {
      if (
        state.draftAnswer &&
        typeof state.draftAnswer === "object" &&
        !Array.isArray(state.draftAnswer)
      ) {
        const matrixData = state.draftAnswer as Record<string, string | number>;
        const value = matrixData[row];
        if (typeof value === "string") {
          return value;
        }
      }
      return "";
    }

    function updateMatrixNumericalValue(row: string, event: Event) {
      const target = event.target as HTMLInputElement;
      let value = target.value;

      // Limit to 3 digits and max value 100
      if (value && value.length > 3) {
        value = value.slice(0, 3);
        target.value = value;
      }

      // Check numeric value for validation but preserve string format
      if (value && Number(value) > 100) {
        target.value = "100";
        value = "100";
      }

      // Store as string to preserve leading zeros (like "00")
      const currentDraft: Record<string, string> = {};

      // Copy existing values, converting to strings if needed
      if (state.draftAnswer && typeof state.draftAnswer === 'object' && !Array.isArray(state.draftAnswer)) {
        Object.entries(state.draftAnswer).forEach(([key, val]) => {
          currentDraft[key] = String(val);
        });
      }

      if (value === "") {
        delete currentDraft[row];
      } else {
        currentDraft[row] = value;
      }
      state.draftAnswer = Object.keys(currentDraft).length > 0 ? currentDraft : null;
      context.emit(
        "matrix-numerical-updated",
        state.draftAnswer,
        props.currentQuestionIndex
      );
    }

    function updateMatrixSubjectiveValue(row: string, event: Event) {
      const target = event.target as HTMLTextAreaElement;
      const value = target.value;

      const currentDraft: Record<string, string> = {};

      if (state.draftAnswer && typeof state.draftAnswer === 'object' && !Array.isArray(state.draftAnswer)) {
        Object.entries(state.draftAnswer).forEach(([key, val]) => {
          currentDraft[key] = String(val);
        });
      }

      if (value.trim() === "") {
        delete currentDraft[row];
      } else {
        currentDraft[row] = value;
      }

      state.draftAnswer = Object.keys(currentDraft).length > 0 ? currentDraft : null;
      context.emit(
        "matrix-subjective-updated",
        state.draftAnswer,
        props.currentQuestionIndex
      );
    }

    function validateMatrixNumericalInput(event: KeyboardEvent) {
      const target = event.target as HTMLInputElement;
      const char = String.fromCharCode(event.which);

      // Only allow numbers
      if (!/[0-9]/.test(char)) {
        event.preventDefault();
        return;
      }

      // Limit to 3 digits
      if (target.value.length >= 3) {
        event.preventDefault();
        return;
      }

      // Check if resulting value would exceed 100
      const newValue = target.value + char;
      if (Number(newValue) > 100) {
        event.preventDefault();
      }
    }

    function labelClass(optionText: String) {
      return [{ "h-4 sm:h-5": optionText == "" }, "flex content-center"];
    }

    function doesNumberContainDecimal(x: Number | null) {
      return String(x).includes(".");
    }

    function doNumericalCharactersExceedLimit(x: Number | null) {
      return String(x).length >= MAX_LENGTH_NUMERICAL_CHARACTERS;
    }

    // cleans whatever the keypad inserted past preventKeypressIfApplicable
    function sanitizeNumericalInput(value: string) {
      return sanitizeNumericalAnswer(
        value,
        isQuestionTypeNumericalFloat.value,
        MAX_LENGTH_NUMERICAL_CHARACTERS
      );
    }

    // a "-" is only allowed as the first character of a numerical answer
    function isMinusSignMisplacedInAnswer(event: InputEvent) {
      const answerBox = event.target as HTMLTextAreaElement | null;
      const answerLength = String(state.numericalAnswer ?? "").length;
      return isMinusSignMisplaced(
        state.numericalAnswer,
        event.data as string,
        answerBox?.selectionStart ?? answerLength,
        answerBox?.selectionEnd ?? answerLength
      );
    }

    function preventKeypressIfApplicable(event: InputEvent) {
      function showErrorNotification(message: string) {
        const existingNotification = document.querySelector(
          ".error-notification"
        );
        if (existingNotification) {
          existingNotification.remove();
        }
        const notification = document.createElement("div");
        notification.className = "error-notification";
        notification.innerText = message;

        // Styling the notification
        Object.assign(notification.style, {
          position: "fixed",
          bottom: "90px", // Adjusted distance from the bottom to avoid UI elements
          left: "50%",
          transform: "translateX(-70%)", // Center horizontally
          backgroundColor: "#f44336",
          color: "white",
          padding: "10px",
          borderRadius: "5px",
          boxShadow: "0 2px 10px rgba(0,0,0,0.2)",
          zIndex: 1000,
          maxWidth: "90%", // Ensure it does not exceed screen width
          textAlign: "center",
          boxSizing: "border-box",
        });

        document.body.appendChild(notification);

        // Automatically remove the notification after 3 seconds
        setTimeout(() => {
          notification.remove();
        }, 2000);
      }

      if (event.data == null) {
        // prevent "Enter" key in android browser decimal keypad mode
        if (event.inputType == "insertLineBreak") event.preventDefault();
        // in other cases, return to escape null type error
        return;
      }

      if (isQuestionTypeSubjective.value) {
        // checks if character limit is reached in case it is set
        if (!hasCharLimit.value) return;
        if (!charactersLeft.value) {
          event.preventDefault();
          return;
        }
      }
      if (isQuestionTypeNumericalFloat.value) {
        const isAlphabet = /[a-zA-Z]/.test(event.data); // Check if the input is an alphabet

        if (isAlphabet) {
          showErrorNotification("Alphabets are not allowed!");
          event.preventDefault();
          return;
        }

        const keysAllowed: string[] = [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          ".",
          "-",
        ];
        const keyPressed: string = event.data;
        if (
          doNumericalCharactersExceedLimit(state.numericalAnswer) ||
          !keysAllowed.includes(keyPressed) ||
          isMinusSignMisplacedInAnswer(event) ||
          // if key is "." but number already has a decimal point, or key "." is entered before any digit, prevent
          (event.data == "." &&
            (doesNumberContainDecimal(state.numericalAnswer) ||
              numericalAnswerValue(state.numericalAnswer) == null))
        ) {
          if (
            event.data == "." &&
            doesNumberContainDecimal(state.numericalAnswer)
          ) {
            showErrorNotification("You have already entered a decimal point!");
          }
          event.preventDefault();
        }
      }
      if (isQuestionTypeNumericalInteger.value) {
        const isAlphabet = /[a-zA-Z]/.test(event.data); // Check if the input is an alphabet

        if (isAlphabet) {
          showErrorNotification("Alphabets are not allowed!");
          event.preventDefault();
          return;
        }

        const keysAllowed: string[] = [
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
          "6",
          "7",
          "8",
          "9",
          "-",
        ];
        const keyPressed: string = event.data;
        if (
          doNumericalCharactersExceedLimit(state.numericalAnswer) ||
          !keysAllowed.includes(keyPressed) ||
          isMinusSignMisplacedInAnswer(event)
        ) {
          event.preventDefault();
        }
      }
    }

    /** "Q.1", as in the one-question view (main showed "Q.1: ") */
    const questionHeaderText = computed(() => {
      return `Q.${props.questionLabel ?? props.currentQuestionIndex + 1}`;
    });
    const questionTypeLabel = computed(() => questionTypeLabelFor(props.questionType));
    const showQuestionTypeLine = computed(() => !isFormQuiz.value && questionTypeLabel.value !== "");

    // styling class for the question image and loading spinner containers
    const questionImageAreaClass = computed(() => ({
      "h-56 mb-4": props.isPortrait,
      "h-28 sm:h-36 md:h-48 lg:h-56 xl:h-80 w-1/2": !props.isPortrait,
    }));

    const areOptionsVisible = computed(() =>
      state.questionTypesWithOptions.has(props.questionType)
    );
    const isSolutionTextPresent = computed(() => props.solutionText != "");
    const isQuestionTypeSubjective = computed(
      () => props.questionType == questionType.SUBJECTIVE
    );
    const isQuestionTypeMultiChoice = computed(
      () => props.questionType == questionType.MULTI_CHOICE
    );
    const isQuestionTypeSingleChoice = computed(
      () => props.questionType == questionType.SINGLE_CHOICE
    );
    const isQuestionTypeSingleChoiceOther = computed(
      () => props.questionType == questionType.SINGLE_CHOICE_OTHER
    );
    const isQuestionTypeNumericalInteger = computed(
      () => props.questionType == questionType.NUMERICAL_INTEGER
    );
    const isQuestionTypeNumericalFloat = computed(
      () => props.questionType == questionType.NUMERICAL_FLOAT
    );
    const isQuestionTypeMatrixMatch = computed(
      () => props.questionType == questionType.MATRIX_MATCH
    );
    const isQuestionTypeMatrixRating = computed(
      () => props.questionType == questionType.MATRIX_RATING
    );
    const singleRowMatrixRatingKey = computed(() => props.matrixRows?.[0] || "");
    const isSingleRowMatrixRating = computed(
      () =>
        isQuestionTypeMatrixRating.value &&
        props.matrixRows?.length === 1 &&
        !String(props.matrixRows[0] || "").trim()
    );
    const matrixRatingOptions = computed(() => props.options as { text?: string }[]);
    const matrixRatingGridStyle = computed(() => ({
      gridTemplateColumns: `repeat(${matrixRatingOptions.value.length || 1}, minmax(0, 1fr))`,
    }));
    const firstMatrixRatingLabel = computed(() => matrixRatingOptions.value[0]?.text || "");
    const lastMatrixRatingLabel = computed(
      () => matrixRatingOptions.value[matrixRatingOptions.value.length - 1]?.text || ""
    );
    const isQuestionTypeMatrixNumerical = computed(
      () => props.questionType == questionType.MATRIX_NUMERICAL
    );
    const isQuestionTypeMatrixSubjective = computed(
      () => props.questionType == questionType.MATRIX_SUBJECTIVE
    );

    // styling class to decide orientation of image + options
    // depending on portrait/landscape orientation
    const orientationClass = computed(() => {
      return [
        {
          "content-center": false,
          "flex-col": false,
        },
        "flex mx-2 md:mx-10 py-4",
      ];
    });

    const optionInputType = computed(() => {
      if (!areOptionsVisible.value) return null;
      if (isQuestionTypeSingleChoice.value || isQuestionTypeSingleChoiceOther.value) {
        return "radio";
      }
      if (isQuestionTypeMultiChoice.value) return "checkbox";
      return null;
    });

    /**
     * classes for the various containers corresponding to the possible types of answers
     * to the various types of questions (options for MCQ, textarea for subjective)
     */
    const answerContainerClass = computed(() => ({
      "w-1/2": false,
      "w-full": true,
    }));

    const hasCharLimit = computed(() => props.maxCharLimit != -1);

    const isAnswerSubmitted = computed(() => {
      if (state.draftAnswer == null) return false;
      if (
        isQuestionTypeNumericalInteger.value ||
        isQuestionTypeNumericalFloat.value
      ) {
        return state.numericalAnswer != null;
      }
      if (isQuestionTypeSingleChoice.value || isQuestionTypeMultiChoice.value) {
        return Array.isArray(state.draftAnswer) && state.draftAnswer.length > 0;
      }
      if (isQuestionTypeSingleChoiceOther.value) {
        return answerOptionIndices(state.draftAnswer, props.questionType).length > 0;
      }
      return true;
    });

    const maxCharLimitClass = computed(() => {
      // class for the character limit text
      if (charactersLeft.value > 0.2 * props.maxCharLimit) {
        return "text-gray-400";
      } else if (charactersLeft.value > 0.1 * props.maxCharLimit) {
        return "text-yellow-500";
      } else return "text-red-400";
    });
    const charactersLeft = computed(() => {
      // number of characters left for the subjective answer if a limit is given
      return props.maxCharLimit - currentAnswerLength.value;
    });
    const currentAnswerLength = computed(() => {
      // length of the current answer (for subjective question)
      if (state.subjectiveAnswer == null) return 0;
      return state.subjectiveAnswer.length;
    });
    const defaultSubjectiveAnswer = computed(() => {
      // the default answer to be shown for the subjective question
      if (!isQuestionTypeSubjective.value) return "";
      if (state.draftAnswer != null && typeof state.draftAnswer == "string") {
        return state.draftAnswer;
      }
      if (state.draftAnswer != null && typeof state.draftAnswer == "number") {
        return String(state.draftAnswer);
      }
      return "";
    });
    const defaultNumericalAnswer = computed(() => {
      if (
        !isQuestionTypeNumericalInteger.value &&
        !isQuestionTypeNumericalFloat.value
      ) {
        return null;
      }
      if (state.draftAnswer != null && typeof state.draftAnswer == "number") {
        return state.draftAnswer;
      }
      return null;
    });
    const isAnswerDisabled = computed(
      () =>
        props.isQuestionDisabled ||
        props.hasQuizEnded
    );
    // input mode refers to keypad being displayed in mobile browsers
    // "numeric" rather than "decimal": the Android decimal keypad has no "-" key
    const getInputMode = computed(() => {
      if (
        isQuestionTypeNumericalInteger.value ||
        isQuestionTypeNumericalFloat.value
      ) {
        return "numeric";
      }
      return "text";
    });

    const subjectiveAnswerBoxStyling = computed(() => [
      {
        "bg-gray-100": isAnswerSubmitted.value,
      },
      "bp-420:h-16 sm:h-20 md:h-22 px-4 placeholder-gray-400 focus:border-gray-200 focus:ring-primary disabled:cursor-not-allowed",
    ]);

    const numericalAnswerBoxStyling = computed(() => [
      {
        "text-green-500 border-green-500":
          ((state.draftAnswer == props.correctAnswer &&
            isQuestionTypeNumericalInteger.value) ||
            (typeof state.draftAnswer == "number" &&
              typeof props.correctAnswer == "number" &&
              Math.abs(state.draftAnswer - props.correctAnswer) < 0.05 &&
              isQuestionTypeNumericalFloat.value)) &&
          isAnswerSubmitted.value &&
          props.isGradedQuestion &&
          (!isQuizAssessment.value ||
            (isQuizAssessment.value && props.hasQuizEnded)),
        "text-red-500 border-red-400":
          ((state.draftAnswer != props.correctAnswer &&
            isQuestionTypeNumericalInteger.value) ||
            (typeof state.draftAnswer == "number" &&
              typeof props.correctAnswer == "number" &&
              Math.abs(state.draftAnswer - props.correctAnswer) >= 0.05 &&
              isQuestionTypeNumericalFloat.value)) &&
          isAnswerSubmitted.value &&
          props.isGradedQuestion &&
          (!isQuizAssessment.value ||
            (isQuizAssessment.value && props.hasQuizEnded)),
        "bg-gray-100":
          (isAnswerSubmitted.value && !props.isGradedQuestion) ||
          (isQuizAssessment.value && !props.hasQuizEnded),
      },
      "h-16 bp-500:h-12 resize-none overflow-hidden px-4 placeholder-gray-400 focus:border-gray-200 focus:ring-primary disabled:cursor-not-allowed",
    ]);

    /**
     * Determines whether options should be displayed horizontally or vertically
     * Shows options horizontally when:
     * - Options are visible and in full text mode
     * - Options are short enough (average length < 20 chars)
     * - Total text length is reasonable (< 100 chars)
     * - Number of options is small (≤ 5)
     * - No HTML content (which might include images)
     */
    const shouldShowOptionsHorizontally = computed(() => {
      // Only apply to full text mode with visible options
      if (!props.showFullText || !areOptionsVisible.value) return false;

      // the "Other" text box needs the full width under its option
      if (isQuestionTypeSingleChoiceOther.value) return false;

      // Don't show horizontally if no options
      if (!props.options || props.options.length === 0) return false;

      // Calculate total text length, stripping HTML tags
      let totalLength = 0;
      let hasHtmlContent = false;

      for (const option of props.options) {
        const optionText = (option as any).text || '';

        // Check if option contains HTML tags (like images)
        if (/<img|<div|<p|<span/i.test(optionText)) {
          hasHtmlContent = true;
          break;
        }

        // Strip HTML tags and calculate length
        const textOnly = optionText.replace(/<[^>]*>/g, '').trim();
        totalLength += textOnly.length;
      }

      // If any option has HTML content, force vertical layout
      if (hasHtmlContent) return false;

      const numOptions = props.options.length;
      const avgLength = totalLength / numOptions;

      // Heuristic: show horizontally if options are short and few
      // Average option length < 20 characters
      // Total length < 100 characters
      // Number of options <= 5
      return avgLength < 20 && totalLength < 100 && numOptions <= 5;
    });

    state.subjectiveAnswer = defaultSubjectiveAnswer.value;
    state.numericalAnswer = defaultNumericalAnswer.value;

    watch(
      () => state.numericalAnswer,
      (newValue) => {
        // when entire answer is deleted, or only "-" is typed, set draftAnswer as null
        state.draftAnswer = numericalAnswerValue(newValue);
        context.emit(
          "numerical-answer-entered",
          state.draftAnswer,
          props.currentQuestionIndex
        );
      }
    );

    watch(
      () => state.subjectiveAnswer,
      (newValue) => {
        if (
          newValue != null &&
          hasCharLimit.value &&
          newValue.length > props.maxCharLimit
        ) {
          // prevent answers more than the character limit from being entered via copy pasting
          state.subjectiveAnswer = newValue.substring(0, props.maxCharLimit);
        }
        state.draftAnswer = state.subjectiveAnswer;
        context.emit(
          "subjective-answer-entered",
          state.subjectiveAnswer,
          props.currentQuestionIndex
        );
      }
    );

    watch(
      () => state.otherText,
      (newValue) => {
        // max_char_limit may arrive as null (not the -1 default) when the question has none
        const limit = props.maxCharLimit;
        if (
          newValue != null &&
          typeof limit == "number" &&
          limit > 0 &&
          newValue.length > limit
        ) {
          // prevent text longer than the character limit (e.g. via copy pasting)
          state.otherText = newValue.substring(0, limit);
          return; // the watcher runs again with the trimmed text
        }
        // only the selected "Other" option carries text
        if (!isOtherOptionWithTextBox(otherOptionIndex.value)) return;
        state.draftAnswer = {
          selected: [otherOptionIndex.value],
          other_text: newValue && newValue.trim() != "" ? newValue : null,
        };
        context.emit(
          "option-selected",
          state.draftAnswer,
          props.currentQuestionIndex
        );
      }
    );

    onMounted(() => {
      queueMathJaxTypeset(mathJaxRoot.value);
    });

    onUpdated(() => {
      queueMathJaxTypeset(mathJaxRoot.value);
    });

    return {
      ...toRefs(state),
      mathJaxRoot,
      questionHeaderText,
      questionTypeLabel,
      showQuestionTypeLine,
      optionBackgroundClass,
      isOptionMarked,
      isOtherOptionWithTextBox,
      otherOptionIndex,
      selectOption,
      isAnswerSubmitted,
      labelClass,
      preventKeypressIfApplicable,
      questionImageAreaClass,
      areOptionsVisible,
      isSolutionTextPresent,
      isQuestionTypeSubjective,
      isQuestionTypeMultiChoice,
      isQuestionTypeSingleChoice,
      isQuestionTypeMatrixMatch,
      isQuestionTypeMatrixRating,
      isSingleRowMatrixRating,
      singleRowMatrixRatingKey,
      matrixRatingGridStyle,
      firstMatrixRatingLabel,
      lastMatrixRatingLabel,
      isQuestionTypeMatrixNumerical,
      isQuestionTypeMatrixSubjective,
      getRowLabel,
      getColumnLabel,
      convertMatrixMatchOptionToString,
      isMatrixMatchOptionMarked,
      selectMatrixOption,
      isMatrixRatingOptionSelected,
      getMatrixNumericalValue,
      updateMatrixNumericalValue,
      getMatrixSubjectiveValue,
      updateMatrixSubjectiveValue,
      validateMatrixNumericalInput,
      orientationClass,
      optionInputType,
      answerContainerClass,
      hasCharLimit,
      charactersLeft,
      maxCharLimitClass,
      isQuizAssessment,
      isAnswerDisabled,
      getInputMode,
      sanitizeNumericalInput,
      subjectiveAnswerBoxStyling,
      numericalAnswerBoxStyling,
      isQuestionTypeNumericalFloat,
      isQuestionTypeNumericalInteger,
      isFormQuiz,
      shouldShowOptionsHorizontally,
    };
  },
  emits: [
    "option-selected",
    "subjective-answer-entered",
    "numerical-answer-entered",
    "matrix-option-selected",
    "matrix-numerical-updated",
    "matrix-subjective-updated",
    "navigate",
  ],
});
</script>

<style>
/* width */
::-webkit-scrollbar {
  width: 6px;
}

/* Track */
::-webkit-scrollbar-track {
  background: #f1f1f1;
}

/* Handle */
::-webkit-scrollbar-thumb {
  background: #888;
}

/* Handle on hover */
::-webkit-scrollbar-thumb:hover {
  background: #555;
}
</style>
