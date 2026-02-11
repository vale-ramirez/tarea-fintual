export type Allocation = Record<string, number>; //eg: { "AAPL": 0.6, "TSLA": 0.4}

export type PriceBySymbol = Record<string, number>; // map of symbol with current market price, eg: { "AAPL": 150.0, "TSLA": 700.0 }

export type RebalanceAction = { //what to do with each stock to rebalance the portfolio based on the allocation and current market prices
  symbol: string; // to identify the stock
  action: "BUY" | "SELL" | "HOLD";
  shares: number; // the quantity of shares to buy/sell or hold
  value: number; // the total value of the transaction (shares * price)
  currentValue: number; // the current value of the holding (shares * current price)
  targetValue: number; // the target value based on the allocation
};

export class Stock {
    public readonly symbol: string; // inmutable identifier for the stock
    public shares: number; //quantity of shares

    constructor(symbol: string, shares: number) {
        this.symbol = symbol;
        this.shares = shares;
    }

    public currentPrice(lastAvailablePrice: number): number { //simulates the current price of the stock, in a real implementation this could be more complicate (e.g., fetching from an API, etc.)
        return lastAvailablePrice;
    }
}

export class Portafolio {
    private readonly allocation: Allocation; //target allocation for the portfolio, eg: { "AAPL": 0.6, "TSLA": 0.4 }
    private readonly holdings: Map<string, Stock>; //map of symbol to Stock, current holdings. 

    constructor(stocks: Stock[], allocation: Allocation) {
        this.holdings = new Map(stocks.map((stock) => [stock.symbol, stock])); // converts for easiest access to stocks by symbol
        this.allocation = allocation;
    }

    //Rebalance by comparing current market value vs. target market value.
    //Method to know which Stocks should be sold and which ones should be bought to have a balanced Portfolio based on the portfolio’s allocation.
    //Assuming we want to mantain the total value of the portfolio.
    public rebalance(prices: PriceBySymbol): RebalanceAction[] {
        this.validateAllocation(); //validate current allocation, important to ensure that rebalnce is correct

        const currentValues = this.calculateCurrentValues(prices); //calculate the current value of each stock
        const totalValue = Object.values(currentValues).reduce(
            (sum, value) => sum + value,
            0
        ); //calculate the total value of the portfolio

        const symbols = new Set<string>([
            ...Object.keys(this.allocation),
            ...Object.keys(currentValues),
        ]); //get all the symbols in the portfolio, to consider missing holdings that should be consider and the ones that should not

        const actions: RebalanceAction[] = [];

        symbols.forEach((symbol) => {
            const price = prices[symbol]; //price for the specific symbol
            if (!price) {
                throw new Error(`Missing price for ${symbol}`);
            }

            const currentValue = currentValues[symbol] ?? 0; // 0 if its only in the allocation but not in holdings
            const targetWeight = this.allocation[symbol] ?? 0; // 0 if its only in holdings but not in the target allocation
            const targetValue = totalValue * targetWeight; 
            const diff = targetValue - currentValue;
            const epsilon = 1e-8;

            if (Math.abs(diff) < epsilon) { // minimal tolerance to avoid unnecessary transactions
                actions.push({
                    symbol,
                    action: "HOLD",
                    shares: 0, // doesnt matter since its HOLD
                    value: 0, // doesnt matter since its HOLD
                    currentValue,
                    targetValue,
                });
                return;
            }

            // if there is symbol in the allocation but not in the holding -> we will buy it. 
            // if there is symbol in the holding but not in the allocation -> we will sell it.
            const action = diff > 0 ? "BUY" : "SELL"; //decides if its a buy or sell action based on the difference between target and current value
            const value = Math.abs(diff);
            // value: how much money we need to move to reach the target
            // price: money per share
            const shares = value / price; // gets the amount of shares to buy/sell based on the price and the value to adjust

            actions.push({
                symbol,
                action,
                shares,
                value,
                currentValue,
                targetValue,
            });
        });

        return actions;
    }


    // Get current values of each holding available in the portfolio. This is used to compare against target values based on allocation.
    private calculateCurrentValues(prices: PriceBySymbol): Record<string, number> {
        const values: Record<string, number> = {};
    
        this.holdings.forEach((stock, symbol) => {
          const lastAvailablePrice = prices[symbol];
          if (!lastAvailablePrice) { // Ensure we have a price for every stock in the portfolio.
            throw new Error(`Missing price for ${symbol}`);
          }
    
          const price = stock.currentPrice(lastAvailablePrice);
          values[symbol] = price * stock.shares;
        });
    
        return values;
    }

    private validateAllocation(): void {
        const totalWeight = Object.values(this.allocation).reduce(
            (sum, value) => sum + value,
            0
        );
        const epsilon = 1e-8; // minimal tolerance

        // Enforce a 100% allocation to keep rebalance math deterministic.
        if (Math.abs(totalWeight - 1) > epsilon) {
            throw new Error(
                `Allocation must sum to 1.0 (100%), received ${totalWeight.toFixed(6)}`
            );
        }
    }
}