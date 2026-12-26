import {OrderError} from "./orderPricing.js";

const transitions = Object.freeze({
  pending:["confirmed","cancelled"],
  confirmed:["processing","cancelled"],
  processing:["shipped","cancelled"],
  shipped:["delivered"],
  delivered:[],
  cancelled:[]
});

export function allowedOrderStatuses(status) {
  return transitions[status] || [];
}

export function validateOrderTransition(current,target) {

  if (current === target) return false;

  if (!allowedOrderStatuses(current).includes(target)) {
    throw new OrderError(
      "This order status transition is not allowed",
      "INVALID_TRANSITION",409
    );
  }

  return true;
}
