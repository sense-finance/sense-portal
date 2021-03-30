import * as React from 'react';

import theme from '../lib/theme';
// import { widget } from '../public/static/charting_library/charting_library';

function getLanguageFromURL() {
  const regex = new RegExp('[\\?&]lang=([^&#]*)');
  const results = regex.exec(window.location.search);
  return results === null ? null : decodeURIComponent(results[1].replace(/\+/g, ' '));
}

type Props = {
  symbol: string;
};

export default class TVChartContainer extends React.PureComponent<any, Props> {
  // static defaultProps = {
  //   interval: 'D',
  //   containerId: 'tv_chart_container',
  //   datafeedUrl: 'https://demo_feed.tradingview.com',
  //   libraryPath: '/static/charting_library/',
  //   chartsStorageUrl: 'https://saveload.tradingview.com',
  //   chartsStorageApiVersion: '1.1',
  //   clientId: 'tradingview.com',
  //   userId: 'public_user_id',
  //   studiesOverrides: {},
  // };
  // tvWidget = null;
  // componentDidMount() {
  //   const widgetOptions = {
  //     locale: 'en',
  //     disabled_features: [
  //       'use_localstorage_for_settings',
  //       'study_templates',
  //       'header_widget',
  //       'control_bar',
  //       'popup_hints',
  //       'timeframes_toolbar',
  //       'border_around_the_chart',
  //       'edit_buttons_in_legend',
  //       'context_menus',
  //       'property_pages',
  //       'show_chart_property_page',
  //       'countdown',
  //       'go_to_date',
  //       'items_favoriting',
  //       'save_chart_properties_to_local_storage',
  //       'compare_symbol',
  //       'symbol_info',
  //       'legend_context_menu',
  //       'volume_force_overlay',
  //       'create_volume_indicator_by_default',
  //     ],
  //     allow_symbol_change: false,
  //     symbol: 'AAPL',
  //     // BEWARE: no trailing slash is expected in feed URL
  //     datafeed: new (window as any).Datafeeds.UDFCompatibleDatafeed(
  //       this.props.datafeedUrl
  //     ),
  //     interval: this.props.interval,
  //     container_id: this.props.containerId,
  //     library_path: this.props.libraryPath,
  //     loading_screen: { backgroundColor: theme.colors.background },
  //     charts_storage_url: this.props.chartsStorageUrl,
  //     charts_storage_api_version: this.props.chartsStorageApiVersion,
  //     client_id: this.props.clientId,
  //     user_id: this.props.userId,
  //     autosize: true,
  //     studies_overrides: {},
  //     overrides: {
  //       'mainSeriesProperties.style': 2,
  //       'mainSeriesProperties.lineStyle.color': theme.colors.primary,
  //       'paneProperties.topMargin': 5,
  //       'paneProperties.bottomMargin': 5,
  //       'scalesProperties.showLeftScale': false,
  //       'mainSeriesProperties.priceAxisProperties.percentage': true,
  //       'paneProperties.background': theme.colors.background,
  //       'paneProperties.gridProperties.color': theme.colors.background,
  //       'paneProperties.vertGridProperties.color': theme.colors.background,
  //       'paneProperties.horzGridProperties.color': theme.colors.background,
  //     },
  //   };
  //   const tvWidget = new widget(widgetOptions as any);
  //   (this as any).tvWidget = tvWidget;
  //   tvWidget.onChartReady(() => {
  //     tvWidget.headerReady().then(() => {
  //       const button = tvWidget.createButton();
  //       button.setAttribute('title', 'Click to show a notification popup');
  //       button.classList.add('apply-common-tooltip');
  //       button.addEventListener('click', () =>
  //         tvWidget.showNoticeDialog({
  //           title: 'Notification',
  //           body: 'TradingView Charting Library API works correctly',
  //           callback: () => {
  //             console.log('Noticed!');
  //           },
  //         })
  //       );
  //       button.innerHTML = 'Check API';
  //     });
  //   });
  // }
  // componentWillUnmount() {
  //   if (this.tvWidget !== null) {
  //     (this as any).tvWidget.remove();
  //     this.tvWidget = null;
  //   }
  // }
  // render() {
  //   return (
  //     <div
  //       id={this.props.containerId}
  //       className={'TVChartContainer'}
  //       {...this.props}
  //     />
  //   );
  // }
}
