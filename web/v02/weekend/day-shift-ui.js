import { brl } from "./money.js";
import {COMMUTE_FARE, cancelDayShift, dayShiftOffer, requestDayShift} from './outside-work.js';
import {spendableMoney} from './procurement-budget.js';

export function dayShiftControls(state, resident, refresh, chooseResident) {
  const section = document.createElement('section');
  section.className = 'day-shift';
  const heading = document.createElement('h3');
  heading.textContent = 'Paid work in town';
  section.append(heading);

  if (chooseResident) {
    const label = document.createElement('label');
    label.textContent = 'Resident';
    const picker = document.createElement('select');
    for (const person of state.people) picker.add(new Option(person.name, person.id));
    picker.value = resident.id;
    picker.onchange = () => {
      chooseResident(picker.value);
      document.querySelector('#finance-screen .day-shift select')?.focus();
    };
    label.append(picker);
    section.append(label);
  }

  const offer = dayShiftOffer(state, resident);
  const job = document.createElement('strong');
  job.textContent = `${offer.job} · ${offer.hours}-hour shift`;
  const pay = document.createElement('p');
  pay.textContent = `${brl(offer.pay)} gross · ${brl(offer.pay - offer.fare)} after bus fare. Round trip costs ${brl(offer.fare)} and takes ${offer.travelMinutes} min. Wages arrive on return.`;
  if (offer.status === 'favour') {
    pay.textContent = 'An unpaid day of work with a lift provided by the neighbours.';
  } else if (offer.bicycle) {
    pay.textContent = `${brl(offer.pay)} on return · ${offer.travelMinutes} min round trip by bicycle. No fare.`;
    if (!resident.outsideWork) pay.append(` If the bicycle is in use at departure, the bus costs ${brl(COMMUTE_FARE)}.`);
  } else if (resident.outsideWork ? resident.outsideWork.fareDue : spendableMoney(state) < offer.fare) {
    pay.append(' The employer covers the bus fare up front and deducts it from pay.');
  }
  const status = document.createElement('p');
  status.textContent = offer.reason;
  section.append(job, pay, status);

  if (offer.available || offer.status === 'queued') {
    const queued = offer.status === 'queued';
    const action = document.createElement('button');
    action.type = 'button';
    action.textContent = queued ? 'Cancel day shift' : 'Book one day shift';
    action.onclick = () => {
      if (queued) cancelDayShift(state, resident);
      else if(!requestDayShift(state,resident)){
        status.textContent='Review this shift in Neighbours → Weekly roda.';
        return;
      }
      refresh();
      document.querySelector('dialog[open] .day-shift button')?.focus();
    };
    section.append(action);
  }
  return section;
}
