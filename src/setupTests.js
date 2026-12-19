// Jest setup (loaded automatically by react-scripts test).
import "@testing-library/jest-dom";

// jsdom does not implement scrolling.
window.scrollTo = jest.fn();
Element.prototype.scrollIntoView = jest.fn();

beforeEach(() => {
  localStorage.clear();
});
