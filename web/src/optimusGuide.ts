import { isModel, modelBenches, modelIds, modules, pageName, route, type Module, type Page } from './lesson'
import { parts } from './simulation/types'

export type Reply = { text: string; links?: Page[] }

function directions(to: Page, from: Page): Reply {
  const name = pageName(to)
  let where = `Choose ${name} in the workspace navigation.`
  if (to === from) where = `You’re already on ${name}.`
  else if (from === 'overview') {
    const section = isModel(to) ? 'Choose an experiment' : 'One motor, five ways to learn'
    where = `On Overview, open ${name} under “${section}”.`
  }
  const description = to === 'overview' ? 'Overview contains the experiment catalog, motor path and lab notebook.'
    : isModel(to) ? modelBenches[to].description : modules[to].intro
  return { text: `${where} ${description}`, links: [to] }
}

const activitiesByTask: Record<Module, RegExp> = {
  explore: /\b(inspect|observe|observation|look inside|cutaway|photos?|camera)\b/,
  lab: /\b(laboratory|experiments?|wir(e|es|ing)|circuits?|leds?)\b/,
  construct: /\b(build|assemble|assembly|fit|put together)\b/,
  'what-if': /\b(predict|predictions?|simulate|models?|compare)\b/,
  investigate: /\b(diagnos\w*|troubleshoot\w*|investigation|probes?|faults?|stalled|stopped)\b/,
}

// Each explanation links back to a bench where the learner can try the idea.
const concepts: { terms: RegExp; text: string; page: Module }[] = [
  {
    terms: /\b(parts|components)\b/, page: 'explore',
    text: 'In Explore you can separate the magnet housing, armature and brush cap. Select a part to see what it does, then fit the three together in Construct.',
  },
  { terms: /\b(armatures?|rotors?)\b/, text: parts.armature.detail, page: 'explore' },
  { terms: /\b(brush(es)?|brush cap|commutators?)\b/, text: parts.cap.detail, page: 'explore' },
  { terms: /\b(magnet housing|housing|stator)\b/, text: parts.housing.detail, page: 'explore' },
  {
    terms: /\b(continuity|open lead|stalled motor|motor stopped)\b/, page: 'investigate',
    text: 'Continuity means there is an unbroken path for current. In Investigate, measure the supply and current first, then isolate power and check each lead. Compare the readings to locate a break.',
  },
  {
    terms: /\b(speed|rpm|faster|slower)\b/, page: 'what-if',
    text: 'RPM means revolutions per minute: how many turns the shaft makes in a minute. In the fixed-load motor model, raising the supply voltage above the stall threshold makes the shaft turn faster.',
  },
  {
    terms: /\b(resistors?|resistance|ohms?)\b/, page: 'what-if',
    text: 'Resistance limits current and is measured in ohms (Ω). Ohm’s law for a resistor is I = V / R: at the same voltage, doubling the resistance halves the current. Try it with the 12 V resistor model.',
  },
  {
    terms: /\b(leds?|light emitting diode)\b/, page: 'lab',
    text: 'An LED is a light-emitting diode. In the Lab it lights when current flows through it in the forward direction. Close the loop and use the series resistor to keep the current in the 5–15 mA target range.',
  },
  {
    terms: /\bcircuits?\b/, page: 'lab',
    text: 'A circuit needs a complete path for current to flow. Disconnect one jumper in the Lab to open the loop: the meter drops to zero and the LED goes dark.',
  },
  {
    terms: /\b(motors?|torque|electromagnetism|magnets?|shaft)\b/, page: 'explore',
    text: 'A brushed DC motor uses direct current to turn electrical energy into rotation. Current in the armature’s coils interacts with the field from the housing magnets, producing a turning force (torque) on the shaft.',
  },
  {
    terms: /\b(dc|direct current)\b/, page: 'explore',
    text: 'DC stands for direct current: electric charge flows in one direction through the supply. In a brushed motor, the commutator switches which windings carry the current as the shaft turns.',
  },
  {
    terms: /\b(voltage|volts?|current|amps?|amperes?)\b/, page: 'lab',
    text: 'Voltage (volts) is the electrical potential difference that drives charge around a closed loop. Current (amperes) is the rate that charge flows. Change the supply voltage in the Lab and watch the ammeter.',
  },
]

const catalog: Reply = {
  text: 'The learning studio has six experiments. Follow a brushed DC motor through five activities, or try the electric bulb, solar panel, pendulum, gear train and hydraulic lift. They all share the notebook on Overview.',
  links: [...route, ...modelIds],
}

const lessonTopic: Reply = {
  text: 'Our lesson follows a brushed DC motor: how a coil and magnets turn its shaft, how to assemble it, and how electrical measurements help explain why it might stop. Start in Explore to see the parts.',
  links: ['explore'],
}

const asksForDirections = /\b(where|which (activity|section|bench)|take me|go to|navigate|want to|how (do|can) i)\b|^(open|find|visit)\b/
const asksAboutTopic = /\b(topics?|subject|what are we learning|learning about|what (will|do) (i|we) learn|(?:lesson|project|app|this|it) (?:is )?about)\b/
const asksAboutWorkbench = /\b(black ?box|workbench|activities|sections|features|available|offers?|what can (i|we|you) do|(?:we|you) have|whats here|this (site|app|project|website)|help)\b/

function normalize(text: string) {
  return text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()
}

export function answerQuestion(question: string, page: Page, previous?: Reply): Reply {
  const text = normalize(question)
  const hasName = (name: string) => ` ${text} `.includes(` ${normalize(name)} `)
  const model = modelIds.find((id) => hasName(id) || hasName(modelBenches[id].name))
  const module = route.find((id) => hasName(modules[id].name))
  const named = model ?? module ?? (/\b(overview|home|lesson map)\b/.test(text) ? 'overview' : undefined)
  const task = route.find((id) => activitiesByTask[id].test(text))
  const concept = concepts.find(({ terms }) => terms.test(text))

  // The lab notebook lives on Overview, even though its name contains “Lab”.
  if (/\b(notebook|history|saved (work|trials?|readings?)|progress)\b/.test(text)) {
    return {
      text: 'Open Overview and select Notebook at the top of the page. Select a saved trial to see its settings, readings and feedback.',
      links: ['overview'],
    }
  }
  if (/\b(feedback|report a (bug|problem))\b/.test(text)) {
    return {
      text: 'Choose Feedback at the top of the page. You can rate the experience, suggest an idea or report a problem.',
    }
  }
  if (/\b(where am i|current (page|section))\b/.test(text)) return directions(page, page)
  if (/\b(next|comes after)\b/.test(text) || (named && /\bafter\b/.test(text))) {
    const current = named ?? page
    if (isModel(current)) return { text: `${pageName(current)} is a standalone experiment. Choose another bench on Overview when you’re ready.`, links: ['overview'] }
    const next = current === 'overview' ? route[0] : route[route.indexOf(current) + 1]
    if (next) return directions(next, page)
    return {
      text: 'Investigate is the last activity. Return to Overview to review your saved trials in the lab notebook.',
      links: ['overview'],
    }
  }
  const destination = named ?? task ?? concept?.page
  if (!named && /\b(experiments|benches)\b/.test(text)) return catalog
  if (destination && (asksForDirections.test(text) || /\b(section|page|activity|module)\b/.test(text))) {
    return directions(destination, page)
  }
  const refersBack = /\b(get there|go there|take me there|open it|where is it|that section)\b/.test(text)
  if (refersBack && previous?.links?.length === 1) {
    return directions(previous.links[0], page)
  }

  if (/\b(start|begin|first activity)\b/.test(text) && !destination) return directions(route[0], page)
  if (model) return directions(model, page)
  if (asksAboutTopic.test(text)) {
    if (page === 'overview') return catalog
    return isModel(page) ? directions(page, page) : lessonTopic
  }
  if (concept) return { text: concept.text, links: [concept.page] }
  if (destination) return directions(destination, page)
  if (asksAboutWorkbench.test(text)) return catalog
  if (/^(hi|hello|hey|who are you)\b/.test(text)) {
    return {
      text: 'I’m Optimus, your BLACKBOX guide. Ask me where to find an activity or how something in the DC motor lesson works. To see everything you can try, open Overview.',
      links: ['overview'],
    }
  }

  return {
    text: 'I can help with the BLACKBOX lesson and where to go. Try “What activities are available?”, “Where can I assemble the motor?” or “What does an armature do?”',
    links: ['overview'],
  }
}
