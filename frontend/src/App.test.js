import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the landing page title', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /apna video call/i })).toBeInTheDocument();
});
