/** @jsxImportSource theme-ui */
import { Box, Flex, Text, Image, jsx } from 'theme-ui';
import { useEffect, useState, useMemo, useRef } from 'react';
import throttle from 'lodash/throttle';
import useSwr from 'swr';
import { matchSorter } from 'match-sorter';
import {
  Combobox,
  ComboboxInput,
  ComboboxPopover,
  ComboboxList,
  ComboboxOption,
  // ComboboxOptionText,
} from '@reach/combobox';

export default function TickerSearch({ onSelect, filterList }) {
  const [term, setTerm] = useState('');
  const results = useCityMatch(term, filterList);
  const handleChange = (event) => setTerm(event.target.value);

  return (
    <Combobox className="pink">
      <ComboboxInput onChange={handleChange} value={term} />
      {results && (
        <ComboboxPopover portal={true}>
          <hr />
          {results.length > 0 ? (
            <ComboboxList>
              {results.slice(0, 3).map((ticker, index) => (
                <ComboboxOption
                  key={index}
                  value={ticker}
                  onClick={() => {
                    onSelect(ticker);
                    setTerm('');
                  }}
                />
              ))}
            </ComboboxList>
          ) : (
            <p
              style={{
                margin: 0,
                color: '#454545',
                padding: '0.25rem 1rem 0.75rem 1rem',
                fontStyle: 'italic',
              }}
            >
              No results :(
            </p>
          )}
        </ComboboxPopover>
      )}
    </Combobox>
  );
}

function useCityMatch(term, filterList) {
  const throttler = useRef(throttle((newValue) => newValue, 100));
  const throttledTerm = useMemo(() => throttler.current(term), [term]);
  const { data: tickers, error } = useSwr('/api/list');

  return useMemo(() => {
    if (term.trim() === '' || !tickers) {
      return null;
    } else {
      const filteredTickers = tickers.filter((t) => !filterList.includes(t));
      return matchSorter(filteredTickers, term);
    }
  }, [throttledTerm, filterList]);
}
