/* Bankroll presentation only. The native PROFILE-only host owns build writes. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BOBankrollUI=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';
 const perkClasses=['safe','colours','glow','animation'];
 const tr=(key,fallback,params)=>{try{const text=globalThis.BOTranslation?.t?.(key,params);return typeof text==='string'&&text!==key?text:fallback;}catch(_){return fallback;}};
 const safeOrnaments='<div class="bankroll-safe-ornaments" data-bankroll-safe-ornaments aria-hidden="true" hidden><i class="bankroll-safe-gold"></i><i class="bankroll-safe-diamond"></i><i class="bankroll-safe-emerald"></i><span class="bankroll-safe-seal" data-bankroll-safe-seal hidden>Bankroll</span></div>';
 const completedTier=(v,id)=>v?.eligible&&Number.isInteger(v.levels?.[id])&&v.levels[id]>=1&&v.levels[id]<=5?v.levels[id]:0;
 const quips=["Compound interest: the only magic trick that needs a calendar.","A bank is just a very patient piggy bank with a suit on.","Rule one of pretend finance: never spend money you only imagined.","Interest is rent, but the house is your own game Bank.","Save a little, save a lot, save like a leaf with a plan.","Budget first, buy second, brag third.","Every coin in the Bank is a tiny promise you kept to yourself.","The interest cap is a fence, not a wall. Climb it slowly.","Cash flow is just money doing laps around your plans.","Debt is a guest that never leaves. Don't invite it to the card table.","A good Bank has three friends: patience, cents and a notebook.","Interest compounds quietly, like moss on a nice rock.","Fictional Money still deserves real bookkeeping.","Deposits are boring. That's why they work.","Compound growth: slow at first, then suddenly everyone asks how.","If your plan needs a miracle, it needs a smaller plan.","Interest is a snail race where the snail keeps winning.","A cent saved is a cent that gets to bring friends next year.","Money is a tool, not a personality.","The Bank remembers everything, even the coins you forgot.","Small deposits, big habits.","Interest pays for waiting. Waiting is a skill.","Never trust a budget that only exists in your head.","Compound interest hates drama and loves routine.","Your Bank is a garden. Water it with cents.","A discount you didn't need is still a loss.","Emergency funds are boring until the day they're heroic.","The best time to save was earlier. The second best is now.","A penny is small. A thousand pennies is a plan.","Interest is the sound of patience cashing in.","Spend on purpose, save on purpose, nap on purpose.","Finance is just maths wearing a tie.","Net worth is a scoreboard nobody should stare at all day.","A budget is a map. You still have to walk.","Compound interest does not care about your feelings, only your calendar.","Keep the cents tidy and the dollars follow.","Every Bank needs a boring month now and then.","Money grows where attention goes.","Interest: the polite way of saying 'thanks for waiting'.","A good deal is a good deal only after you read the small print.","Two coins saved today are three coins next year. Probably.","The safest investment is knowing where your money went.","A Bank with a plan sleeps better than a Bank with a hunch.","Compound interest is a snowball that never melts.","Budgeting is deciding once instead of worrying daily.","Cash is quiet. Debt is loud. Choose quiet.","Interest loves a tidy ledger and a boring Tuesday.","Small, boring, repeated: the whole secret.","If it sounds too good, it's a spreadsheet with a hat.","Compound interest at 0.01% does more than it looks.","An interest rate of 0.01% is a slow, polite superpower.","Compound interest at 0.05% does more than it looks.","An interest rate of 0.05% is a slow, polite superpower.","Compound interest at 0.1% does more than it looks.","An interest rate of 0.1% is a slow, polite superpower.","Compound interest at 0.25% does more than it looks.","An interest rate of 0.25% is a slow, polite superpower.","Compound interest at 0.5% does more than it looks.","An interest rate of 0.5% is a slow, polite superpower.","Compound interest at 1% does more than it looks.","An interest rate of 1% is a slow, polite superpower.","Compound interest at 1.5% does more than it looks.","An interest rate of 1.5% is a slow, polite superpower.","Compound interest at 2% does more than it looks.","An interest rate of 2% is a slow, polite superpower.","Compound interest at 3% does more than it looks.","An interest rate of 3% is a slow, polite superpower.","Compound interest at 4.2% does more than it looks.","An interest rate of 4.2% is a slow, polite superpower.","Compound interest at 5% does more than it looks.","An interest rate of 5% is a slow, polite superpower.","Compound interest at 7% does more than it looks.","An interest rate of 7% is a slow, polite superpower.","Compound interest at 9% does more than it looks.","An interest rate of 9% is a slow, polite superpower.","1 cents a day is a habit, not a hobby.","2 cents a day is a habit, not a hobby.","3 cents a day is a habit, not a hobby.","5 cents a day is a habit, not a hobby.","10 cents a day is a habit, not a hobby.","25 cents a day is a habit, not a hobby.","50 cents a day is a habit, not a hobby.","100 cents a day is a habit, not a hobby.","250 cents a day is a habit, not a hobby.","500 cents a day is a habit, not a hobby.","1000 cents a day is a habit, not a hobby.","Growing from $1 to $5 takes boring months. Enjoy them.","Growing from $5 to $20 takes boring months. Enjoy them.","Growing from $20 to $100 takes boring months. Enjoy them.","Growing from $100 to $1K takes boring months. Enjoy them.","Growing from $1K to $10K takes boring months. Enjoy them.","Crypto: fictional coins, real maths homework.","Oh! Solana just reached a peak of $80 today!!!","Bitcoin is a number with a fan club.","No real crypto in the card room. Only pretend tokens.","A wallet is a pocket for imaginary coins.","Blockchain: a notebook everyone can read and nobody can erase.","Coins go up, coins go down, the leaf stays calm.","Gas fees are the toll booth of pretend crypto.","HODL is just 'wait' wearing sunglasses.","A token with no use is a sticker with a price tag.","Mining crypto burns electricity. Mining gems burns patience.","The market is a rollercoaster with no seatbelts and free snacks.","Never put your whole Bank into one shiny coin.","Crypto winter is when the coins wear tiny scarves.","A pump with no plan is just a bounce.","Solana, Ethereum, Bitcoin: three cats, three moods.","Decentralised means everyone and no one is in charge.","A seed phrase is a password that grew up.","Coins can fork. Plans shouldn't.","Whale spotted! Everyone pretend to be a small fish.","If a coin promises 900% a day, it's a bedtime story.","Pretend tokens are free. Pretend regret is not.","The chart went sideways and everyone called it a strategy.","Bear market: the time to learn names of things.","Bull market: the time to learn the word 'maybe'.","A wallet with zero balance is still a wallet.","Crypto is 10% technology, 90% group chat.","Tokens are not pokemon. You cannot catch them all safely.","The coin with the loudest logo is rarely the calmest.","Mining rigs hum like very expensive bees.","A fake coin can't fake a ledger. Check twice.","The best token is the one you understand.","Market cap is just a number wearing a crown.","Airdrops are gifts with paperwork.","If the whitepaper needs a translator, walk away slowly.","Stablecoins are coins that promised to sit still.","Layer two is layer one with a backpack.","A node is a computer that refuses to forget.","Consensus is everyone agreeing to disagree politely.","Your keys, your coins. Their keys, their coins.","Pretend crypto: 100% fictional, 0% lambo.","The candle is red. The leaf is green. Balance restored.","Volume up, patience up.","A coin that only goes up has not met Tuesday yet.","Cold wallets are for coins that need a blanket.","The mempool is a queue with anxiety.","Mint responsibly, or don't mint at all.","Halving is a haircut the whole network agrees to.","A fork in the chain is a family reunion with lawyers.","Oh! Solana just reached a peak of $12 today!!!","Solana touched $12 and the whole chat woke up.","Oh! Solana just reached a peak of $40 today!!!","Solana touched $40 and the whole chat woke up.","Solana touched $80 and the whole chat woke up.","Oh! Solana just reached a peak of $150 today!!!","Solana touched $150 and the whole chat woke up.","Oh! Solana just reached a peak of $320 today!!!","Solana touched $320 and the whole chat woke up.","Oh! Solana just reached a peak of $1.2K today!!!","Solana touched $1.2K and the whole chat woke up.","Oh! Solana just reached a peak of $2.4K today!!!","Solana touched $2.4K and the whole chat woke up.","Oh! Solana just reached a peak of $18 today!!!","Solana touched $18 and the whole chat woke up.","Oh! Solana just reached a peak of $7 today!!!","Solana touched $7 and the whole chat woke up.","Oh! Solana just reached a peak of $60 today!!!","Solana touched $60 and the whole chat woke up.","Oh! Solana just reached a peak of $1,000 today!!!","Solana touched $1,000 and the whole chat woke up.","Oh! Solana just reached a peak of $240 today!!!","Solana touched $240 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $12 today!!!","Bitcoin touched $12 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $40 today!!!","Bitcoin touched $40 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $80 today!!!","Bitcoin touched $80 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $150 today!!!","Bitcoin touched $150 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $320 today!!!","Bitcoin touched $320 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $1.2K today!!!","Bitcoin touched $1.2K and the whole chat woke up.","Oh! Bitcoin just reached a peak of $2.4K today!!!","Bitcoin touched $2.4K and the whole chat woke up.","Oh! Bitcoin just reached a peak of $18 today!!!","Bitcoin touched $18 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $7 today!!!","Bitcoin touched $7 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $60 today!!!","Bitcoin touched $60 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $1,000 today!!!","Bitcoin touched $1,000 and the whole chat woke up.","Oh! Bitcoin just reached a peak of $240 today!!!","Bitcoin touched $240 and the whole chat woke up.","Oh! Ethereum just reached a peak of $12 today!!!","Ethereum touched $12 and the whole chat woke up.","Oh! Ethereum just reached a peak of $40 today!!!","Ethereum touched $40 and the whole chat woke up.","Oh! Ethereum just reached a peak of $80 today!!!","Ethereum touched $80 and the whole chat woke up.","Oh! Ethereum just reached a peak of $150 today!!!","Ethereum touched $150 and the whole chat woke up.","Oh! Ethereum just reached a peak of $320 today!!!","Ethereum touched $320 and the whole chat woke up.","Oh! Ethereum just reached a peak of $1.2K today!!!","Ethereum touched $1.2K and the whole chat woke up.","Oh! Ethereum just reached a peak of $2.4K today!!!","Ethereum touched $2.4K and the whole chat woke up.","Oh! Ethereum just reached a peak of $18 today!!!","Ethereum touched $18 and the whole chat woke up.","Oh! Ethereum just reached a peak of $7 today!!!","Ethereum touched $7 and the whole chat woke up.","Oh! Ethereum just reached a peak of $60 today!!!","Ethereum touched $60 and the whole chat woke up.","Oh! Ethereum just reached a peak of $1,000 today!!!","Ethereum touched $1,000 and the whole chat woke up.","Oh! Ethereum just reached a peak of $240 today!!!","Ethereum touched $240 and the whole chat woke up.","Oh! Cardano just reached a peak of $12 today!!!","Cardano touched $12 and the whole chat woke up.","Oh! Cardano just reached a peak of $40 today!!!","Cardano touched $40 and the whole chat woke up.","Oh! Cardano just reached a peak of $80 today!!!","Cardano touched $80 and the whole chat woke up.","Oh! Cardano just reached a peak of $150 today!!!","Cardano touched $150 and the whole chat woke up.","Oh! Cardano just reached a peak of $320 today!!!","Cardano touched $320 and the whole chat woke up.","Oh! Cardano just reached a peak of $1.2K today!!!","Cardano touched $1.2K and the whole chat woke up.","Oh! Cardano just reached a peak of $2.4K today!!!","Cardano touched $2.4K and the whole chat woke up.","Oh! Cardano just reached a peak of $18 today!!!","Cardano touched $18 and the whole chat woke up.","Oh! Cardano just reached a peak of $7 today!!!","Cardano touched $7 and the whole chat woke up.","Oh! Cardano just reached a peak of $60 today!!!","Cardano touched $60 and the whole chat woke up.","Oh! Cardano just reached a peak of $1,000 today!!!","Cardano touched $1,000 and the whole chat woke up.","Oh! Cardano just reached a peak of $240 today!!!","Cardano touched $240 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $12 today!!!","Dogecoin touched $12 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $40 today!!!","Dogecoin touched $40 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $80 today!!!","Dogecoin touched $80 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $150 today!!!","Dogecoin touched $150 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $320 today!!!","Dogecoin touched $320 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $1.2K today!!!","Dogecoin touched $1.2K and the whole chat woke up.","Oh! Dogecoin just reached a peak of $2.4K today!!!","Dogecoin touched $2.4K and the whole chat woke up.","Oh! Dogecoin just reached a peak of $18 today!!!","Dogecoin touched $18 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $7 today!!!","Dogecoin touched $7 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $60 today!!!","Dogecoin touched $60 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $1,000 today!!!","Dogecoin touched $1,000 and the whole chat woke up.","Oh! Dogecoin just reached a peak of $240 today!!!","Dogecoin touched $240 and the whole chat woke up.","Oh! Polkadot just reached a peak of $12 today!!!","Polkadot touched $12 and the whole chat woke up.","Oh! Polkadot just reached a peak of $40 today!!!","Polkadot touched $40 and the whole chat woke up.","Oh! Polkadot just reached a peak of $80 today!!!","Polkadot touched $80 and the whole chat woke up.","Oh! Polkadot just reached a peak of $150 today!!!","Polkadot touched $150 and the whole chat woke up.","Oh! Polkadot just reached a peak of $320 today!!!","Polkadot touched $320 and the whole chat woke up.","Oh! Polkadot just reached a peak of $1.2K today!!!","Polkadot touched $1.2K and the whole chat woke up.","Oh! Polkadot just reached a peak of $2.4K today!!!","Polkadot touched $2.4K and the whole chat woke up.","Oh! Polkadot just reached a peak of $18 today!!!","Polkadot touched $18 and the whole chat woke up.","Oh! Polkadot just reached a peak of $7 today!!!","Polkadot touched $7 and the whole chat woke up.","Oh! Polkadot just reached a peak of $60 today!!!","Polkadot touched $60 and the whole chat woke up.","Oh! Polkadot just reached a peak of $1,000 today!!!","Polkadot touched $1,000 and the whole chat woke up.","Oh! Polkadot just reached a peak of $240 today!!!","Polkadot touched $240 and the whole chat woke up.","Oh! Avalanche just reached a peak of $12 today!!!","Avalanche touched $12 and the whole chat woke up.","Oh! Avalanche just reached a peak of $40 today!!!","Avalanche touched $40 and the whole chat woke up.","Oh! Avalanche just reached a peak of $80 today!!!","Avalanche touched $80 and the whole chat woke up.","Oh! Avalanche just reached a peak of $150 today!!!","Avalanche touched $150 and the whole chat woke up.","Oh! Avalanche just reached a peak of $320 today!!!","Avalanche touched $320 and the whole chat woke up.","Oh! Avalanche just reached a peak of $1.2K today!!!","Avalanche touched $1.2K and the whole chat woke up.","Oh! Avalanche just reached a peak of $2.4K today!!!","Avalanche touched $2.4K and the whole chat woke up.","Oh! Avalanche just reached a peak of $18 today!!!","Avalanche touched $18 and the whole chat woke up.","Oh! Avalanche just reached a peak of $7 today!!!","Avalanche touched $7 and the whole chat woke up.","Oh! Avalanche just reached a peak of $60 today!!!","Avalanche touched $60 and the whole chat woke up.","Oh! Avalanche just reached a peak of $1,000 today!!!","Avalanche touched $1,000 and the whole chat woke up.","Oh! Avalanche just reached a peak of $240 today!!!","Avalanche touched $240 and the whole chat woke up.","Oh! Chainlink just reached a peak of $12 today!!!","Chainlink touched $12 and the whole chat woke up.","Oh! Chainlink just reached a peak of $40 today!!!","Chainlink touched $40 and the whole chat woke up.","Oh! Chainlink just reached a peak of $80 today!!!","Chainlink touched $80 and the whole chat woke up.","Oh! Chainlink just reached a peak of $150 today!!!","Chainlink touched $150 and the whole chat woke up.","Oh! Chainlink just reached a peak of $320 today!!!","Chainlink touched $320 and the whole chat woke up.","Oh! Chainlink just reached a peak of $1.2K today!!!","Chainlink touched $1.2K and the whole chat woke up.","Oh! Chainlink just reached a peak of $2.4K today!!!","Chainlink touched $2.4K and the whole chat woke up.","Oh! Chainlink just reached a peak of $18 today!!!","Chainlink touched $18 and the whole chat woke up.","Oh! Chainlink just reached a peak of $7 today!!!","Chainlink touched $7 and the whole chat woke up.","Oh! Chainlink just reached a peak of $60 today!!!","Chainlink touched $60 and the whole chat woke up.","Oh! Chainlink just reached a peak of $1,000 today!!!","Chainlink touched $1,000 and the whole chat woke up.","Oh! Chainlink just reached a peak of $240 today!!!","Chainlink touched $240 and the whole chat woke up.","Oh! Polygon just reached a peak of $12 today!!!","Polygon touched $12 and the whole chat woke up.","Oh! Polygon just reached a peak of $40 today!!!","Polygon touched $40 and the whole chat woke up.","Oh! Polygon just reached a peak of $80 today!!!","Polygon touched $80 and the whole chat woke up.","Oh! Polygon just reached a peak of $150 today!!!","Polygon touched $150 and the whole chat woke up.","Oh! Polygon just reached a peak of $320 today!!!","Polygon touched $320 and the whole chat woke up.","Oh! Polygon just reached a peak of $1.2K today!!!","Polygon touched $1.2K and the whole chat woke up.","Oh! Polygon just reached a peak of $2.4K today!!!","Polygon touched $2.4K and the whole chat woke up.","Oh! Polygon just reached a peak of $18 today!!!","Polygon touched $18 and the whole chat woke up.","Oh! Polygon just reached a peak of $7 today!!!","Polygon touched $7 and the whole chat woke up.","Oh! Polygon just reached a peak of $60 today!!!","Polygon touched $60 and the whole chat woke up.","Oh! Polygon just reached a peak of $1,000 today!!!","Polygon touched $1,000 and the whole chat woke up.","Oh! Polygon just reached a peak of $240 today!!!","Polygon touched $240 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $12 today!!!","Arbitrum touched $12 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $40 today!!!","Arbitrum touched $40 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $80 today!!!","Arbitrum touched $80 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $150 today!!!","Arbitrum touched $150 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $320 today!!!","Arbitrum touched $320 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $1.2K today!!!","Arbitrum touched $1.2K and the whole chat woke up.","Oh! Arbitrum just reached a peak of $2.4K today!!!","Arbitrum touched $2.4K and the whole chat woke up.","Oh! Arbitrum just reached a peak of $18 today!!!","Arbitrum touched $18 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $7 today!!!","Arbitrum touched $7 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $60 today!!!","Arbitrum touched $60 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $1,000 today!!!","Arbitrum touched $1,000 and the whole chat woke up.","Oh! Arbitrum just reached a peak of $240 today!!!","Arbitrum touched $240 and the whole chat woke up.","Oh! Optimism just reached a peak of $12 today!!!","Optimism touched $12 and the whole chat woke up.","Oh! Optimism just reached a peak of $40 today!!!","Optimism touched $40 and the whole chat woke up.","Oh! Optimism just reached a peak of $80 today!!!","Optimism touched $80 and the whole chat woke up.","Oh! Optimism just reached a peak of $150 today!!!","Optimism touched $150 and the whole chat woke up.","Oh! Optimism just reached a peak of $320 today!!!","Optimism touched $320 and the whole chat woke up.","Oh! Optimism just reached a peak of $1.2K today!!!","Optimism touched $1.2K and the whole chat woke up.","Oh! Optimism just reached a peak of $2.4K today!!!","Optimism touched $2.4K and the whole chat woke up.","Oh! Optimism just reached a peak of $18 today!!!","Optimism touched $18 and the whole chat woke up.","Oh! Optimism just reached a peak of $7 today!!!","Optimism touched $7 and the whole chat woke up.","Oh! Optimism just reached a peak of $60 today!!!","Optimism touched $60 and the whole chat woke up.","Oh! Optimism just reached a peak of $1,000 today!!!","Optimism touched $1,000 and the whole chat woke up.","Oh! Optimism just reached a peak of $240 today!!!","Optimism touched $240 and the whole chat woke up.","Oh! Sui just reached a peak of $12 today!!!","Sui touched $12 and the whole chat woke up.","Oh! Sui just reached a peak of $40 today!!!","Sui touched $40 and the whole chat woke up.","Oh! Sui just reached a peak of $80 today!!!","Sui touched $80 and the whole chat woke up.","Oh! Sui just reached a peak of $150 today!!!","Sui touched $150 and the whole chat woke up.","Oh! Sui just reached a peak of $320 today!!!","Sui touched $320 and the whole chat woke up.","Oh! Sui just reached a peak of $1.2K today!!!","Sui touched $1.2K and the whole chat woke up.","Oh! Sui just reached a peak of $2.4K today!!!","Sui touched $2.4K and the whole chat woke up.","Oh! Sui just reached a peak of $18 today!!!","Sui touched $18 and the whole chat woke up.","Oh! Sui just reached a peak of $7 today!!!","Sui touched $7 and the whole chat woke up.","Oh! Sui just reached a peak of $60 today!!!","Sui touched $60 and the whole chat woke up.","Oh! Sui just reached a peak of $1,000 today!!!","Sui touched $1,000 and the whole chat woke up.","Oh! Sui just reached a peak of $240 today!!!","Sui touched $240 and the whole chat woke up.","Oh! Aptos just reached a peak of $12 today!!!","Aptos touched $12 and the whole chat woke up.","Oh! Aptos just reached a peak of $40 today!!!","Aptos touched $40 and the whole chat woke up.","Oh! Aptos just reached a peak of $80 today!!!","Aptos touched $80 and the whole chat woke up.","Oh! Aptos just reached a peak of $150 today!!!","Aptos touched $150 and the whole chat woke up.","Oh! Aptos just reached a peak of $320 today!!!","Aptos touched $320 and the whole chat woke up.","Oh! Aptos just reached a peak of $1.2K today!!!","Aptos touched $1.2K and the whole chat woke up.","Oh! Aptos just reached a peak of $2.4K today!!!","Aptos touched $2.4K and the whole chat woke up.","Oh! Aptos just reached a peak of $18 today!!!","Aptos touched $18 and the whole chat woke up.","Oh! Aptos just reached a peak of $7 today!!!","Aptos touched $7 and the whole chat woke up.","Oh! Aptos just reached a peak of $60 today!!!","Aptos touched $60 and the whole chat woke up.","Oh! Aptos just reached a peak of $1,000 today!!!","Aptos touched $1,000 and the whole chat woke up.","Oh! Aptos just reached a peak of $240 today!!!","Aptos touched $240 and the whole chat woke up.","Oh! Near just reached a peak of $12 today!!!","Near touched $12 and the whole chat woke up.","Oh! Near just reached a peak of $40 today!!!","Near touched $40 and the whole chat woke up.","Oh! Near just reached a peak of $80 today!!!","Near touched $80 and the whole chat woke up.","Oh! Near just reached a peak of $150 today!!!","Near touched $150 and the whole chat woke up.","Oh! Near just reached a peak of $320 today!!!","Near touched $320 and the whole chat woke up.","Oh! Near just reached a peak of $1.2K today!!!","Near touched $1.2K and the whole chat woke up.","Oh! Near just reached a peak of $2.4K today!!!","Near touched $2.4K and the whole chat woke up.","Oh! Near just reached a peak of $18 today!!!","Near touched $18 and the whole chat woke up.","Oh! Near just reached a peak of $7 today!!!","Near touched $7 and the whole chat woke up.","Oh! Near just reached a peak of $60 today!!!","Near touched $60 and the whole chat woke up.","Oh! Near just reached a peak of $1,000 today!!!","Near touched $1,000 and the whole chat woke up.","Oh! Near just reached a peak of $240 today!!!","Near touched $240 and the whole chat woke up.","Oh! Tron just reached a peak of $12 today!!!","Tron touched $12 and the whole chat woke up.","Oh! Tron just reached a peak of $40 today!!!","Tron touched $40 and the whole chat woke up.","Oh! Tron just reached a peak of $80 today!!!","Tron touched $80 and the whole chat woke up.","Oh! Tron just reached a peak of $150 today!!!","Tron touched $150 and the whole chat woke up.","Oh! Tron just reached a peak of $320 today!!!","Tron touched $320 and the whole chat woke up.","Oh! Tron just reached a peak of $1.2K today!!!","Tron touched $1.2K and the whole chat woke up.","Oh! Tron just reached a peak of $2.4K today!!!","Tron touched $2.4K and the whole chat woke up.","Oh! Tron just reached a peak of $18 today!!!","Tron touched $18 and the whole chat woke up.","Oh! Tron just reached a peak of $7 today!!!","Tron touched $7 and the whole chat woke up.","Oh! Tron just reached a peak of $60 today!!!","Tron touched $60 and the whole chat woke up.","Oh! Tron just reached a peak of $1,000 today!!!","Tron touched $1,000 and the whole chat woke up.","Oh! Tron just reached a peak of $240 today!!!","Tron touched $240 and the whole chat woke up.","Oh! Cosmos just reached a peak of $12 today!!!","Cosmos touched $12 and the whole chat woke up.","Oh! Cosmos just reached a peak of $40 today!!!","Cosmos touched $40 and the whole chat woke up.","Oh! Cosmos just reached a peak of $80 today!!!","Cosmos touched $80 and the whole chat woke up.","Oh! Cosmos just reached a peak of $150 today!!!","Cosmos touched $150 and the whole chat woke up.","Oh! Cosmos just reached a peak of $320 today!!!","Cosmos touched $320 and the whole chat woke up.","Oh! Cosmos just reached a peak of $1.2K today!!!","Cosmos touched $1.2K and the whole chat woke up.","Oh! Cosmos just reached a peak of $2.4K today!!!","Cosmos touched $2.4K and the whole chat woke up.","Oh! Cosmos just reached a peak of $18 today!!!","Cosmos touched $18 and the whole chat woke up.","Oh! Cosmos just reached a peak of $7 today!!!","Cosmos touched $7 and the whole chat woke up.","Oh! Cosmos just reached a peak of $60 today!!!","Cosmos touched $60 and the whole chat woke up.","Oh! Cosmos just reached a peak of $1,000 today!!!","Cosmos touched $1,000 and the whole chat woke up.","Oh! Cosmos just reached a peak of $240 today!!!","Cosmos touched $240 and the whole chat woke up.","Solana whales are splashing again. Stay small, stay safe.","Solana is down 11% today. Deep breath, leaf.","Bitcoin whales are splashing again. Stay small, stay safe.","Bitcoin is down 5% today. Deep breath, leaf.","Ethereum whales are splashing again. Stay small, stay safe.","Ethereum is down 18% today. Deep breath, leaf.","Cardano whales are splashing again. Stay small, stay safe.","Cardano is down 2% today. Deep breath, leaf.","Dogecoin whales are splashing again. Stay small, stay safe.","Dogecoin is down 2% today. Deep breath, leaf.","Polkadot whales are splashing again. Stay small, stay safe.","Polkadot is down 2% today. Deep breath, leaf.","Avalanche whales are splashing again. Stay small, stay safe.","Avalanche is down 11% today. Deep breath, leaf.","Chainlink whales are splashing again. Stay small, stay safe.","Chainlink is down 2% today. Deep breath, leaf.","Polygon whales are splashing again. Stay small, stay safe.","Polygon is down 5% today. Deep breath, leaf.","Arbitrum whales are splashing again. Stay small, stay safe.","Arbitrum is down 2% today. Deep breath, leaf.","Headline: Solana printed $6 on a pretend exchange today.","Headline: Bitcoin printed $6 on a pretend exchange today.","Headline: Ethereum printed $6 on a pretend exchange today.","Headline: Cardano printed $6 on a pretend exchange today.","Headline: Dogecoin printed $6 on a pretend exchange today.","Headline: Polkadot printed $6 on a pretend exchange today.","Headline: Avalanche printed $6 on a pretend exchange today.","Headline: Chainlink printed $6 on a pretend exchange today.","Headline: Solana printed $33 on a pretend exchange today.","Headline: Bitcoin printed $33 on a pretend exchange today.","Headline: Ethereum printed $33 on a pretend exchange today.","Headline: Cardano printed $33 on a pretend exchange today.","Headline: Dogecoin printed $33 on a pretend exchange today.","Headline: Polkadot printed $33 on a pretend exchange today.","Headline: Avalanche printed $33 on a pretend exchange today.","Headline: Chainlink printed $33 on a pretend exchange today.","Headline: Solana printed $95 on a pretend exchange today.","Headline: Bitcoin printed $95 on a pretend exchange today.","Headline: Ethereum printed $95 on a pretend exchange today.","Headline: Cardano printed $95 on a pretend exchange today.","Headline: Dogecoin printed $95 on a pretend exchange today.","Headline: Polkadot printed $95 on a pretend exchange today.","Headline: Avalanche printed $95 on a pretend exchange today.","Headline: Chainlink printed $95 on a pretend exchange today.","Headline: Solana printed $480 on a pretend exchange today.","Headline: Bitcoin printed $480 on a pretend exchange today.","Headline: Ethereum printed $480 on a pretend exchange today.","Headline: Cardano printed $480 on a pretend exchange today.","Headline: Dogecoin printed $480 on a pretend exchange today.","Headline: Polkadot printed $480 on a pretend exchange today.","Headline: Avalanche printed $480 on a pretend exchange today.","Headline: Chainlink printed $480 on a pretend exchange today.","Headline: Solana printed $3.1K on a pretend exchange today.","Headline: Bitcoin printed $3.1K on a pretend exchange today.","Headline: Ethereum printed $3.1K on a pretend exchange today.","Headline: Cardano printed $3.1K on a pretend exchange today.","Headline: Dogecoin printed $3.1K on a pretend exchange today.","Headline: Polkadot printed $3.1K on a pretend exchange today.","Headline: Avalanche printed $3.1K on a pretend exchange today.","Headline: Chainlink printed $3.1K on a pretend exchange today.","Headline: Solana printed $12.5K on a pretend exchange today.","Headline: Bitcoin printed $12.5K on a pretend exchange today.","Headline: Ethereum printed $12.5K on a pretend exchange today.","Headline: Cardano printed $12.5K on a pretend exchange today.","Headline: Dogecoin printed $12.5K on a pretend exchange today.","Headline: Polkadot printed $12.5K on a pretend exchange today.","Headline: Avalanche printed $12.5K on a pretend exchange today.","Headline: Chainlink printed $12.5K on a pretend exchange today.","Business is a lemonade stand with better handwriting.","A job is trading time for tokens. A business trades tokens for time.","Hire slow, thank fast.","Every tycoon started with one very small spreadsheet.","Profit is what's left after the receipts.","If you can't explain the plan in one sentence, it's two plans.","Customers remember how you made them feel, not your logo.","A business with no cash flow is a hobby with invoices.","Meetings are where minutes are taken and hours are lost.","Good bosses make the boring parts fair.","A salary is a starting point, not a ceiling.","Your first customer is braver than your first investor.","A shop is a promise with a door.","Marketing is telling the truth louder.","If the numbers scare you, look at them more often.","A tiny business done well beats a huge one done vaguely.","Overhead is the rent you pay to your own ambition.","Every spreadsheet has a story and half of it is wrong.","Negotiate like you might work with them again. You might.","Pricing is a conversation, not a guess.","A brand is a reputation with a font.","Work smart, then work smart again.","Cash in the drawer beats promises in the post.","The best business card is a job done properly.","Inventory is money wearing a cardboard hat.","A contract is a friendship with footnotes.","Investors buy plans, not vibes.","Small margins, big patience.","You can't scale a mess.","Learn accounting. It's the grammar of business.","A good hire saves you a hundred bad hours.","Every empire begins as a market stall.","Sell what people need, then make it nice.","A late invoice is a loan you never agreed to.","Keep the receipts. Future you is a lawyer.","A business plan is a map drawn before the roads.","Customer service is marketing you can't fake.","If you love the product, learn to love the paperwork.","Debt is a business partner who never helps.","Time is the only inventory that never restocks.","A boring business that pays beats a cool one that doesn't.","Delegate the task, not the blame.","Your calendar is your real org chart.","A shop that opens on time earns trust for free.","Quality is a habit, not a launch day.","Every no is data. Every yes is work.","A founder is a janitor with a vision.","Compound reputation is slower than compound interest and worth more.","Sell the second one before buying the third.","Growth eats cash. Feed it carefully.","A 10m build teaches patience better than a lecture.","A 30m build teaches patience better than a lecture.","A 1h build teaches patience better than a lecture.","A 2h build teaches patience better than a lecture.","A 3h build teaches patience better than a lecture.","A 6h build teaches patience better than a lecture.","A 12h build teaches patience better than a lecture.","A 24h build teaches patience better than a lecture.","A 48h build teaches patience better than a lecture.","Every cashier learns the same first lesson: count carefully.","A good cashier is worth three loud ones.","Every analyst learns the same first lesson: count carefully.","A good analyst is worth three loud ones.","Every miner learns the same first lesson: count carefully.","A good miner is worth three loud ones.","Every trader learns the same first lesson: count carefully.","A good trader is worth three loud ones.","Every manager learns the same first lesson: count carefully.","A good manager is worth three loud ones.","Every auditor learns the same first lesson: count carefully.","A good auditor is worth three loud ones.","Every engineer learns the same first lesson: count carefully.","A good engineer is worth three loud ones.","Every clerk learns the same first lesson: count carefully.","A good clerk is worth three loud ones.","Every broker learns the same first lesson: count carefully.","A good broker is worth three loud ones.","Every apprentice learns the same first lesson: count carefully.","A good apprentice is worth three loud ones.","Every foreman learns the same first lesson: count carefully.","A good foreman is worth three loud ones.","Every accountant learns the same first lesson: count carefully.","A good accountant is worth three loud ones.","Every geologist learns the same first lesson: count carefully.","A good geologist is worth three loud ones.","Every hauler learns the same first lesson: count carefully.","A good hauler is worth three loud ones.","Every jeweller learns the same first lesson: count carefully.","A good jeweller is worth three loud ones.","Every banker learns the same first lesson: count carefully.","A good banker is worth three loud ones.","Every courier learns the same first lesson: count carefully.","A good courier is worth three loud ones.","Staking: your coins take a nap and wake up with friends.","A validator is a referee with a calculator.","Stake small, learn big.","Locked coins are coins in a timeout chair.","Yield is a promise with an asterisk.","If the yield is enormous, the risk is wearing a disguise.","Unstaking takes time because trust takes time.","A validator with no uptime is a lamp with no bulb.","Delegation is lending your coins to a team you trust.","Rewards are interest with a technical accent.","Slashing is the universe's way of saying 'read the docs'.","Staking rewards compound if you let them.","A pool is a group project with money.","Lock-up periods teach patience the hard way.","Epochs are the calendar of staking.","Stake with people who answer emails.","A node that sleeps loses rewards. So do plans.","Yield farming: gardening with extra steps.","Liquidity is water. Don't drink it all.","APR is a headline. Real returns are the article.","Delegated coins still belong to you. Mostly.","A good validator is boring and online.","Rewards arrive slowly, like good handwriting.","Don't stake what you might need tomorrow.","Staking is a marathon with tiny snacks.","Validators compete by being reliable, not loud.","The best yield is the one you still have next year.","Unbonding is the cool-down lap.","A network is only as strong as its sleepy validators.","Coins that work while you sleep are still your coins.","Reward compounding is the quietest superpower.","A staking plan is a nap schedule with maths.","If you can't name the risk, don't stake the coins.","Delegation is trust with a receipt.","Epoch rewards feel like finding coins in a coat.","A slashed validator ruins the whole vibe.","Stake, wait, check, repeat.","Yield is not free money. It's paid for by someone.","Pooled staking is a group hug with rules.","The chain rewards uptime and punishes drama.","Staking rewards at 0.01% feel small until they repeat.","Staking rewards at 0.05% feel small until they repeat.","Staking rewards at 0.1% feel small until they repeat.","Staking rewards at 0.25% feel small until they repeat.","Staking rewards at 0.5% feel small until they repeat.","Staking rewards at 1% feel small until they repeat.","Staking rewards at 1.5% feel small until they repeat.","Staking rewards at 2% feel small until they repeat.","Staking rewards at 3% feel small until they repeat.","Staking rewards at 4.2% feel small until they repeat.","Staking rewards at 5% feel small until they repeat.","Staking rewards at 7% feel small until they repeat.","Staking rewards at 9% feel small until they repeat.","Fictional casino only. Real money stays in your pocket.","The house edge is a polite way of saying 'probably not'.","A lucky streak is a story. A budget is a plan.","Bet small, laugh loud, go home.","The cards don't remember last round. Neither should you.","Chasing losses is a race with no finish line.","Odds are honest. Feelings are not.","A coin flip is 50/50, no matter how confident you feel.","If you're playing to win it back, stop playing.","Casino chips are tokens. Your savings are not.","Every jackpot story forgets the thousand quiet losses.","Play for fun, never for rent.","The best bluff is the one you didn't need.","House always wins slowly. That's the whole trick.","A hot streak is just variance wearing a hat.","Set a limit before the first bet, not after the fifth.","Pretend roulette, real maths.","Luck is a guest. Discipline is the landlord.","The wheel has no memory and no mercy.","You can't out-stare a house edge.","Slot machines are random number generators with lights.","A break-even night is a good night.","Betting more doesn't make the odds kinder.","The only sure bet is the one you skip.","Cards are random. Your decisions are not.","Losing streaks end. Budgets don't restart.","A jackpot is a rumour until it's in your hand.","Play the game, don't let the game play you.","If the bet needs courage, it's too big.","Free spins still cost attention.","Odds don't care about your mood.","The house has a spreadsheet. You have a hunch.","Pretend poker, real patience.","Never borrow to bet. Ever.","A good fold is a win you can't see.","Every casino has a clock for a reason.","The dice are fair. The plan might not be.","Small stakes, clear head.","You can't win a game you can't leave.","Luck loves people who stop on time.","Odds of 1:2 still don't owe you a win.","Odds of 3:1 still don't owe you a win.","Odds of 7:2 still don't owe you a win.","Odds of 5:4 still don't owe you a win.","Odds of 9:1 still don't owe you a win.","Odds of 2:5 still don't owe you a win.","Odds of 11:4 still don't owe you a win.","Odds of 13:2 still don't owe you a win.","Odds of 4:1 still don't owe you a win.","Odds of 6:5 still don't owe you a win.","Odds of 20:1 still don't owe you a win.","Odds of 50:1 still don't owe you a win.","Ranges: a poker hand's whole wardrobe.","Tight range, big respect.","A wide range is a wide open door.","Position changes everything, even your range.","The spread is the gap between what you hope and what you pay.","Range advantage is quiet power.","If your range is too wide, your stack gets thin.","Polarised ranges: either nuts or nothing.","Merged range: everything at once, carefully.","A range chart is a map, not a rulebook.","Your opponent's range shrinks with every bet.","GTO is a compass, not a satnav.","Exploitative play is reading the room.","Range vs range, not hand vs hand.","Balance your range or get read like a poster.","The top of your range should be scary.","The bottom of your range should be cheap.","Bluff with the hands that can't win otherwise.","Every range has a story. Learn to read it.","A narrow range is easy to attack.","Ranges widen when the price drops.","Preflop ranges decide postflop moods.","Equity is a range's bank balance.","A range bet is a polite threat.","If you always have it, you never get paid.","If you never have it, you always get called.","Ranges are probability wearing a costume.","The board changes the range more than the hand.","Range merging is a chess move with cards.","Bet sizing is range speak.","A capped range is a nervous range.","Uncapped range, unlimited worry for them.","Count combos, not feelings.","A blocker is a range's missing tooth.","Polarise when you want folds.","Condense when you want calls.","Range charts are long. Patience is longer.","Your range is your reputation at the table.","Play the range you have, not the one you want.","Every hand you fold narrows what they think you hold.","A 1:2 spot is a maths question, not a feeling.","A 3:1 spot is a maths question, not a feeling.","A 7:2 spot is a maths question, not a feeling.","A 5:4 spot is a maths question, not a feeling.","A 9:1 spot is a maths question, not a feeling.","A 2:5 spot is a maths question, not a feeling.","A 11:4 spot is a maths question, not a feeling.","A 13:2 spot is a maths question, not a feeling.","A 4:1 spot is a maths question, not a feeling.","A 6:5 spot is a maths question, not a feeling.","A 20:1 spot is a maths question, not a feeling.","A 50:1 spot is a maths question, not a feeling.","Stonks only go up. Until they don't.","Buy high, sell low, learn, repeat. Please don't.","Diamond hands, paper plans.","The stonk market is a mood ring with numbers.","A green day is not a personality.","Red days are tuition fees.","Time in the market beats timing the vibe.","Diversify: don't put all your leaves in one basket.","A ticker is a heartbeat, not a promise.","If everyone is yelling 'buy', check your ears.","The trend is a friend who changes phone numbers.","Stonks are fictional here. The maths is real.","Earnings season: when spreadsheets get dramatic.","A dividend is a tiny high five from a company.","Volatility is the price of admission.","The market can stay irrational longer than your patience.","Pump and dump is a crime with a rhythm.","Charts are history, not prophecy.","A stop loss is a seatbelt.","Leverage is a trampoline over a cliff.","Index funds: boring, beautiful.","Your portfolio is a garden, not a slot machine.","Corrections are the market clearing its throat.","A bubble is a story with a countdown.","Nobody rings a bell at the top.","Buy the dip, if the dip has a reason.","The best trade is often no trade.","Stonks love a rumour and hate a receipt.","If it's a sure thing, it's a sales pitch.","Green candles are not guarantees.","Long term is a superpower disguised as boredom.","The market rewards patience and taxes panic.","A ticker symbol is not a personality trait.","Watch the business, not just the chart.","Cash is a position too.","Every crash is someone's buying opportunity.","A portfolio with one stock is a bet with a nickname.","Prices are opinions until you sell.","The dip doesn't owe you a rebound.","Slow money is still money.","A tycoon is a person who kept the receipts.","Empires are built one boring Tuesday at a time.","Every monopoly started as a small shop with big notes.","A tycoon counts in thousands before dreaming in millions.","Own the boring business. Everyone else owns the flashy one.","Wealth is quiet. Debt is loud.","A magnate is a manager with better shoes.","Tycoons hire people smarter than their ego.","The first million is a habit, not an event.","A fortune is a pile of small decisions.","Own assets that pay you while you sleep.","A tycoon's calendar is their real net worth.","Nobody builds an empire alone. They build a team.","A family business is a trust exercise with invoices.","Buy land, they're not making more of it. Or gems.","A tycoon knows the price of everything and the value of most.","Debt-funded empires fall faster than they rise.","Sign the contract after the coffee, not before.","A tycoon's best investment is a good accountant.","Riches follow systems, not moods.","Own the pipeline, not just the product.","A monopoly on patience is legal.","Every fortune has a boring origin story.","A tycoon listens to the person who counts the stock.","The corner office is a chair with a view.","A conglomerate is a family of businesses behaving.","Profit is applause from the market.","A tycoon never confuses a good year with a good system.","Wealth compounds like interest with better clothes.","Build the thing people need twice a week.","A tycoon's notebook is worth more than their car.","Own the warehouse, rent the hype.","Big plans need small first steps and firm handshakes.","A magnate retires when the system works without them.","An empire of one shop is still an empire.","The richest person in the room is usually the calmest.","Invest in boring. Retire interesting.","A tycoon's risk is measured, not felt.","Cash flow is a tycoon's heartbeat.","Own the machine that makes the money, not just the money.","Empires are built in 10m chunks, not in one afternoon.","Empires are built in 30m chunks, not in one afternoon.","Empires are built in 1h chunks, not in one afternoon.","Empires are built in 2h chunks, not in one afternoon.","Empires are built in 3h chunks, not in one afternoon.","Empires are built in 6h chunks, not in one afternoon.","Empires are built in 12h chunks, not in one afternoon.","Empires are built in 24h chunks, not in one afternoon.","Empires are built in 48h chunks, not in one afternoon.","The jump from $1 to $5 is a system, not luck.","The jump from $5 to $20 is a system, not luck.","The jump from $20 to $100 is a system, not luck.","The jump from $100 to $1K is a system, not luck.","The jump from $1K to $10K is a system, not luck.","Gem mining: purple rocks, grey rocks, big plans.","A gem is a stone that learned to sparkle.","Clusters are the jackpot of the mine: 100 gems in one hug.","Every gem starts as an ordinary card scoring.","0.1% is small. So is a seed.","Steel cards are the miners of the deck.","Gold cards dig a little deeper.","A cluster is pink because it's embarrassed by its luck.","Gems are rare, so the mine rewards patience.","Stone is common. That's why it's the foundation.","A pickaxe is just optimism with a handle.","Deep mines have better gems and worse air.","Every stone you break is a gem that might be hiding.","A gem cutter's rule: measure twice, polish once.","Clusters hide inside the rarest rolls.","Mining is 1% luck and 99% showing up with a lamp.","A rock with a secret is called an ore.","Gems don't grow on trees. Stones barely do.","A stone card scoring is a small guaranteed win.","The best mines are the ones you keep coming back to.","Purple for gems, grey for stones, pink for surprises.","A gem in the deck is a promise with facets.","Every sparkle has a boring origin.","Stone walls hold up gem vaults.","Mine carefully: the cave remembers.","A cluster is three currencies arguing about maths.","Chipping away is still progress.","Gems reward the player who plays the cards.","A rock is a gem with stage fright.","The deeper the shaft, the better the story.","Stones build. Gems buy. Clusters brag.","A miner's luck is a miner's habit.","Every mine has a favourite card.","Gem veins run where you least expect.","One stone per card is how a wall gets built.","A cluster is 100 gems wearing a pink coat.","The mine doesn't care about your feelings, only your cards.","Polish the gem, not the excuse.","Stone is honest. Gems are dramatic.","Mining rewards the deck you actually built.","1 more cards scoring is 1 more chances at a gem.","2 more cards scoring is 2 more chances at a gem.","3 more cards scoring is 3 more chances at a gem.","5 more cards scoring is 5 more chances at a gem.","10 more cards scoring is 10 more chances at a gem.","25 more cards scoring is 25 more chances at a gem.","50 more cards scoring is 50 more chances at a gem.","100 more cards scoring is 100 more chances at a gem.","250 more cards scoring is 250 more chances at a gem.","500 more cards scoring is 500 more chances at a gem.","1000 more cards scoring is 1000 more chances at a gem.","Gems at 10m are rarer and prouder.","Gems at 50m are rarer and prouder.","Gems at 120m are rarer and prouder.","Gems at 400m are rarer and prouder.","Gems at 1km are rarer and prouder.","Gems at 2km are rarer and prouder.","Mining: moving rocks with purpose.","A mine is a hole with a business plan.","Every tunnel starts with one swing.","Ore is a rock that passed its exams.","A pickaxe and a plan beat a shovel and a dream.","Miners measure progress in metres, not moods.","The cave doesn't care how strong you feel.","Good lighting is half of mining.","A shaft is a hallway for patience.","Coal, copper, quartz: all rocks with different attitudes.","Mine the easy seam first, learn the hard one later.","A lantern is cheaper than regret.","Every rock has a lesson and a weight.","Mining is a conversation with the ground.","The deeper you go, the more you listen.","A collapsed tunnel is a plan that skipped a step.","Minerals are the earth's old notebooks.","Smelt it before you sell it.","A gemstone is a rock with good manners.","Mining rigs: computers that dig numbers.","Stone by stone, the wall becomes a castle.","A mine with no exit plan is a cave.","Tools first, glory later.","A good miner checks the ceiling twice.","Every load of stone builds something.","Ore veins are nature's treasure map.","A rock is heavy until it's useful.","Mining is slow because rocks are stubborn.","The best mines are well ventilated and well documented.","A drill is patience with a motor.","Quarry, shaft, tunnel: three ways to ask the earth nicely.","A miner's best tool is a full stomach.","Every gem was once somebody's ordinary rock.","Digging is a form of hope.","Rock bottom is only bad in stories.","A cart full of stone is a cart full of progress.","Mining rewards the person who comes back tomorrow.","The earth gives nothing away for free.","A map of the mine is worth a dozen picks.","Deep work and deep mines look the same from above.","1 stones in the cart is 1 steps closer to a wall.","2 stones in the cart is 2 steps closer to a wall.","3 stones in the cart is 3 steps closer to a wall.","5 stones in the cart is 5 steps closer to a wall.","10 stones in the cart is 10 steps closer to a wall.","25 stones in the cart is 25 steps closer to a wall.","50 stones in the cart is 50 steps closer to a wall.","100 stones in the cart is 100 steps closer to a wall.","250 stones in the cart is 250 steps closer to a wall.","500 stones in the cart is 500 steps closer to a wall.","1000 stones in the cart is 1000 steps closer to a wall.","At 10m down, the mine starts telling secrets.","At 50m down, the mine starts telling secrets.","At 120m down, the mine starts telling secrets.","At 400m down, the mine starts telling secrets.","At 1km down, the mine starts telling secrets.","At 2km down, the mine starts telling secrets."];
 const QUIP_MS=8000;
 function remaining(ms,round=true){
  const s=round?Math.ceil(ms/1000):ms/1000,h=Math.floor(s/3600),m=Math.floor(s/60)%60;
  return [h?`${h}h`:'',m?`${m}m`:'',s%60||!h&&!m?`${s%60}s`:''].filter(Boolean).join(' ');
 }
 function create(model,host){
  const projects=model.projects,ids=Object.keys(projects),selector=id=>`[data-bankroll-${id}]`,n=(bank,id)=>bank?.querySelector(selector(id));
  const projectName=id=>tr('bankroll.project.'+id,projects[id]?.name??String(id));
  const projectButton=(bank,id)=>n(bank,`start="${id}"`);
  // The UI can display a canonical quote and read the shared ledger. It cannot
  // spend, mark a build paid, or refund. Only the fixed owner command can.
  function buildPrice(id,level){
   try{return level?globalThis.BOBankrollStage2?.priceAt(id,level)??null:null;}catch(_){return null;}
  }
  const priceLabel=price=>globalThis.BOBankrollStage2.priceLabel(price);
  const mounted=new WeakSet(),safeMounted=new WeakSet(),tierClasses=new WeakMap(),tokens=new WeakMap(),plans=new WeakMap(),receipts=new WeakSet();
  let cancelControl=null,upgrade=null;
  let binding=null,interval=null,bank=null,opened=false,pending=null,clock=null,waiting=null,uncertain=false,feedback='',cancelMotion=null,passiveAt=-Infinity,generation=0,cueSerial=0,fxSuspended=false;
   let buildSoundAt=-Infinity,buildSoundJob='',shinyAt=-Infinity,shinyUntil=0,shinyTimer=null;
  const markup=()=>`<section class="bankroll-pet" data-bankroll-pet aria-label="Bankroll"><button type="button" class="bankroll-toggle" data-bankroll-toggle aria-expanded="false" aria-controls="bankroll-builds"><img src="bankroll-portrait.jpg" width="320" height="180" alt=""><span><b class="bankroll-name" data-bankroll-name>Bankroll</b><br><small data-bankroll-projects-toggle>${tr('bankroll.ui.projects','Build projects')}</small></span></button><p data-bankroll-status role="timer" aria-live="off"></p><p data-bankroll-mood hidden></p><section id="bankroll-builds" data-bankroll-builds aria-labelledby="bankroll-build-title" hidden><h3 id="bankroll-build-title" data-bankroll-build-title>${tr('bankroll.ui.projects','Build projects')}</h3><p data-bankroll-costs>${tr('bankroll.ui.costs','Costs Gems and Stones · one build at a time')}</p><p data-bankroll-menu-status role="status"></p><ul>${ids.map(id=>`<li><button type="button" data-bankroll-start="${id}"><span class="bankroll-project-name" data-bankroll-project-label>${projectName(id)}</span><small data-bankroll-current-${id}></small><small data-bankroll-next-${id}></small></button></li>`).join('')}</ul><div data-bankroll-cancel-area></div><button type="button" data-bankroll-check hidden>${tr('bankroll.ui.check','Check completion')}</button></section></section><div class="bankroll-interest" data-bankroll-interest hidden><p data-bankroll-payout></p><div class="bankroll-rail" data-bankroll-rail aria-hidden="true"></div><p data-bankroll-ticks></p></div><section class="bankroll-interest-enhanced" data-bankroll-interest-panel aria-label="${tr('bankroll.ui.interestAria','Fictional Money interest')}" hidden><p data-bankroll-interest-advice></p><div class="bankroll-interest-earned" data-bankroll-interest-progress role="progressbar" aria-label="${tr('bankroll.ui.progressAria','Interest earned toward current cap')}" aria-valuemin="0" aria-valuemax="100" hidden><span data-bankroll-interest-fill aria-hidden="true"></span></div><p data-bankroll-interest-figure></p><p data-bankroll-interest-streak></p></section>`;
  function scope(d){return d?.profile?{owner:d.owner,slot:d.slot,context:d.context,run:d.run?._uiId??null}:null;}
  const sameOwner=(a,b)=>!!a&&!!b&&a.owner===b.owner&&a.slot===b.slot&&a.context===b.context;
  const same=(a,b)=>sameOwner(a,b)&&a.run===b.run;
  const ownerBound=k=>!!k?.owner&&k.slot!=null&&typeof k.context==='string';
  const TAP_WAIT_MS=3000;
  const canBuild=(d,k)=>d.visible===true&&d.writable===true&&d.ownerGood!==false&&ownerBound(k)&&same(k,binding);
  function getView(d,at){try{return model.view(d.profile,at);}catch(_){return null;}}
  function txt(el,value){
    if(!el)return;
    const node=el.firstChild;
    if(node?.nodeType===3&&node===el.lastChild){if(node.data!==value)node.data=value;}
    else if(!node)el.append(el.ownerDocument.createTextNode(value));
    else if(el.textContent!==value)el.textContent=value;
   }
  function flag(el,key,value){if(el&&el[key]!==value)el[key]=value;}
  function attr(el,key,value){if(el&&el.getAttribute?.(key)!==value)el.setAttribute(key,value);}
  function paintStatic(target){
   const projectsLabel=tr('bankroll.ui.projects','Build projects');
   txt(target.querySelector?.('[data-bankroll-projects-toggle]'),projectsLabel);
   txt(target.querySelector?.('[data-bankroll-build-title]'),projectsLabel);
   txt(target.querySelector?.('[data-bankroll-costs]'),tr('bankroll.ui.costs','Costs Gems and Stones · one build at a time'));
   txt(n(target,'check'),tr('bankroll.ui.check','Check completion'));
   attr(n(target,'interest-panel'),'aria-label',tr('bankroll.ui.interestAria','Fictional Money interest'));
   attr(n(target,'interest-progress'),'aria-label',tr('bankroll.ui.progressAria','Interest earned toward current cap'));
  }
  function clearShiny(target){
   if(shinyTimer!==null){clearTimeout(shinyTimer);shinyTimer=null;}
   shinyUntil=0;
   if(target)target.classList.remove('bankroll-shiny');
  }
  function stopInterval(){if(interval!==null){host.stop(interval);interval=null;}}
  function stopMotion(){cancelMotion?.();cancelMotion=null;}
  function clearTiers(target){
   if(!target)return;
   for(const cls of Object.values(tierClasses.get(target)??{}))if(cls)target.classList.toggle(cls,false);
   tierClasses.delete(target);
   if(safeMounted.has(target)){flag(n(target,'safe-ornaments'),'hidden',true);flag(n(target,'safe-seal'),'hidden',true);}
  }
  function paintTiers(target,d,v){
   if(!d.visible||d.ownerGood===false||!ownerBound(scope(d))||fxSuspended){clearTiers(target);return;}
   let classes=tierClasses.get(target);if(!classes){classes={};tierClasses.set(target,classes);}
   for(const id of perkClasses){
    const level=(!['glow','animation'].includes(id)||d.effects===true)?completedTier(v,id):0;
    const cls=level>=2?'bankroll-'+id+'-lv'+level:null;
    if(classes[id]===cls)continue;
    if(classes[id])target.classList.toggle(classes[id],false);
    if(cls)target.classList.toggle(cls,true);
    classes[id]=cls;
   }
   const safe=completedTier(v,'safe');
   if(safe>=3&&!safeMounted.has(target)){target.insertAdjacentHTML('beforeend',safeOrnaments);safeMounted.add(target);}
   if(safeMounted.has(target)){flag(n(target,'safe-ornaments'),'hidden',safe<3);flag(n(target,'safe-seal'),'hidden',safe!==5);}
  }
  function clearPerks(target){
   clearTiers(target);
   for(const id of ['mounted',...perkClasses])target?.classList.toggle('bankroll-'+id,false);
   flag(n(target,'pet'),'hidden',true);flag(n(target,'interest'),'hidden',true);
   clearAdvice(target);
  }
  function clearCancel(){cancelControl?.el.remove();cancelControl=null;}
  function paintCancel(target,d,v,disabled){
   const area=n(target,'cancel-area'),k=scope(d);
   if(!opened||!v.active||!area?.ownerDocument){clearCancel();return;}
   if(!same(k,cancelControl?.scope)||cancelControl?.bank!==target||cancelControl?.job!==v.job||cancelControl?.version!==v.expectedVersion||!cancelControl.el.isConnected){
    clearCancel();const el=area.ownerDocument.createElement('button');el.type='button';el.dataset.bankrollCancel='';
    area.append(el);
    cancelControl={el,bank:target,scope:k,job:v.job,revision:v.revision,version:v.expectedVersion};
   }
   let refund;
   try{refund=host.refund(v);}catch(_){/* An unreadable record is not a legacy build. */}
   const note=refund?tr('bankroll.cancel.refund','Refund {price} (50%, rounded down)',{price:priceLabel(refund)}):refund===null?tr('bankroll.cancel.norefund','No refund: this build has no paid receipt (builds started before this update are not refunded).'):tr('bankroll.cancel.unavailable','Payment record unavailable. Reload safely.');
   txt(cancelControl.el,tr('bankroll.cancel.button','Cancel Building {project} · {note}',{project:projectName(v.active.project),note}));
   flag(cancelControl.el,'disabled',disabled||refund===undefined);
  }
  // Projects 8-10 change the save format once. Before the first one, one plain
  // notice says so; nothing is written or paid until its own button is pressed.
  const needsNotice=(v,id)=>v.expectedVersion!==4&&model.upgradeProjects?.includes(id)===true;
  function clearUpgrade(){upgrade?.el.remove();upgrade=null;}
  function paintUpgrade(target,d,v,disabled){
   const k=scope(d);
   if(!upgrade)return;
   if(!opened||v.active||upgrade.bank!==target||!same(k,upgrade.scope)||upgrade.revision!==v.revision||!needsNotice(v,upgrade.id)||!upgrade.el.isConnected){clearUpgrade();return;}
   const project=projectName(upgrade.id);
   txt(upgrade.title,tr('bankroll.upgrade.title','Before you start {project}',{project}));
   txt(upgrade.text,tr('bankroll.upgrade.text','After this build starts, older versions of the game cannot open this save. Keep using this version or a newer one. Your progress stays the same.'));
   txt(upgrade.yes,tr('bankroll.upgrade.yes','Start {project}',{project})+' · '+priceLabel(buildPrice(upgrade.id,v.nextLevels[upgrade.id])));
   txt(upgrade.no,tr('bankroll.upgrade.no','Not now'));
   flag(upgrade.yes,'disabled',disabled||projectButton(target,upgrade.id)?.disabled!==false);
  }
  function askUpgrade(d,v,id){
   clearUpgrade();const button=projectButton(bank,id),doc=bank.ownerDocument,el=doc.createElement('div');
   el.className='bankroll-upgrade';el.dataset.bankrollUpgrade=id;el.setAttribute('role','group');
   const title=doc.createElement('b'),text=doc.createElement('p'),yes=doc.createElement('button'),no=doc.createElement('button');
   title.id='bankroll-upgrade-title';text.id='bankroll-upgrade-text';el.setAttribute('aria-labelledby',title.id);el.setAttribute('aria-describedby',text.id);
   yes.type=no.type='button';yes.dataset.bankrollUpgradeYes='';no.dataset.bankrollUpgradeNo='';
   el.append(title,text,yes,no);button.after(el);
   upgrade={el,title,text,yes,no,id,bank,scope:scope(d),revision:v.revision};feedback='';paint(d,v);yes.focus?.({preventScroll:true});el.scrollIntoView?.({block:'nearest'});return true;
  }
  const expected=v=>({expectedRevision:v.revision,...(v.expectedVersion?{expectedVersion:v.expectedVersion}:{})});
  function suspend(){
   clearCancel();clearUpgrade();
   stopInterval();stopMotion();clearTiers(bank);fxSuspended=true;pending?.abort();opened=false;generation++;
   clearAdvice(bank);clearQuip(bank);
   flag(n(bank,'builds'),'hidden',true);attr(n(bank,'toggle'),'aria-expanded','false');
  }
  function rescope(d){
   const k=scope(d);
   if(same(k,binding)||(!k&&!binding))return k;
   // The build clock/refusal belong to PROFILE; a new logical run cancels
   // display and FX, but does not rewind an existing build in the same slot.
   if(!sameOwner(k,binding)){clock=null;waiting=null;uncertain=false;}
   suspend();fxSuspended=false;clearPerks(bank);bank=null;binding=k;passiveAt=-Infinity;feedback='';
   return k;
  }
  function inspect(d){
   if(!rescope(d))return null;
   const wall=host.now(),v=getView(d,wall);
   if(!v?.eligible)return null;
   if(waiting!==null&&waiting!==v.job)waiting=null;
   if(!v.active){clock=null;return v;}
   if(clock?.job!==v.job||clock.startedAt!==v.active.startedAt)clock={job:v.job,startedAt:v.active.startedAt,sample:null};
   clock.sample=model.observeClock(wall,Math.floor(host.monotonic()),clock.sample);
   return getView(d,clock.sample.at);
  }
  function paintInterest(target,d,show){
   const node=n(target,'interest');let estimate=null;
   if(show)try{estimate=host.estimate(d.run);}catch(_){/* Hide an unprovable quote. */}
   flag(node,'hidden',!estimate);if(!estimate)return;
   const {payout,principal,principalLimit,tickStep:estTickStep,tickCount:estTickCount,pending:bill,green,rentalCost}=estimate;
   if(estimate.compound){
    txt(n(target,'payout'),tr('uiC.compound.payout','Compound Interest: +5% of your current Bank at every cash out.')+': '+money2(payout)+' · '+tr('uiC.compound.simpleOff','Simple Interest is off.')+' '+tr('uiC.compound.rounding','Rounded down to whole cents.'));
    flag(n(target,'rail'),'hidden',true);txt(n(target,'ticks'),'');return;
   }
   const text=tr(bill?'bankroll.interest.bill':'bankroll.interest.expected',bill?'On the current bill':'Expected money interest')+': '+money2(payout);
   txt(n(target,'payout'),text+(green?' · '+tr('bankroll.interest.green','Green Deck'):rentalCost?' · '+(bill?tr('bankroll.interest.after','after'):tr('bankroll.interest.allowing','allowing for'))+' $'+rentalCost+' '+tr('bankroll.interest.rental','Rental'):''));
   const tickStep=estTickStep||5,tickCount=estTickCount||Math.max(1,Math.round(principalLimit/tickStep)),fill=Math.min(tickCount,Math.floor(Math.max(0,principal)/tickStep));
   const rail=n(target,'rail'),key=String(tickCount)+':'+fill;
   if(rail&&rail.dataset.steps!==key){
    rail.dataset.steps=key;rail.style?.setProperty('--bankroll-ticks',tickCount);
    while(rail.children.length>tickCount)rail.lastElementChild.remove();
     while(rail.children.length<tickCount)rail.append(rail.ownerDocument.createElement('i'));
     for(let i=0;i<tickCount;i++)rail.children[i].classList.toggle('filled',i<fill);
   }
   txt(n(target,'ticks'),tr('bankroll.interest.ticks','Bank principal · $'+tickStep+' ticks · $'+principalLimit+' rail',{tick:String(tickStep),limit:String(principalLimit)}));
  }
  function clearAdvice(target){
   flag(n(target,'interest-panel'),'hidden',true);txt(n(target,'interest-advice'),'');
   flag(n(target,'interest-progress'),'hidden',true);flag(n(target,'interest-figure'),'hidden',true);
   txt(n(target,'interest-figure'),'');txt(n(target,'interest-streak'),'');
   const mood=n(target,'mood');flag(mood,'hidden',true);txt(mood,'');attr(mood,'data-mood','');
  }
  function readAdvice(d,v){
   if(typeof host.interestAdvice!=='function'||completedTier(v,'interest')<2||!d.run?._uiId||!canBuild(d,scope(d))||d.ownerGood!==true||d.uncertain||uncertain||fxSuspended)return null;
   try{const q=host.interestAdvice(d);return q?.tier===v.levels.interest&&Number.isFinite(q.bank)?q:null;}catch(_){return null;}
  }
  function cents(s){const text=s.padStart(3,'0');return '$'+text.slice(0,-2)+'.'+text.slice(-2);}
  function money2(value){
   const n=Number(value)||0,parts=String(Math.abs(n)).toLowerCase().split('e'),digits=parts[0].replace('.',''),point=parts[0].split('.')[0].length+Number(parts[1]||0);
   const text=point<=0?'0.'+'0'.repeat(-point)+digits:point>=digits.length?digits+'0'.repeat(point-digits.length):digits.slice(0,point)+'.'+digits.slice(point),split=text.split('.');
   return (n<0?'-':'')+'$'+split[0]+'.'+((split[1]||'').padEnd(2,'0').slice(0,2));
  }
  /* The teaching paragraph is advice, not a quote. It follows the PLAYER level:
   * from level 3 it is on screen whenever the Bankroll panel is, at any Interest
   * project level, with or without a run. Below 3 the section is hidden outright.
   * Only the numbers stay gated behind a provable estimate.
   * The level comes from the host view; the profile is the fallback so a host
   * that forgets `level` can never silently kill the paragraph again. */
  const ADVICE_GENERAL='Fictional Money only. Interest is a game bonus for keeping money in your Bank. A bigger Bank raises the interest cap. Save toward it if it fits your run.';
  function paintAdvice(target,q,show){
   if(!show){clearAdvice(target);return;}
   const section=n(target,'interest-panel'),bar=n(target,'interest-progress');
   if(!q){
    flag(section,'hidden',false);txt(n(target,'interest-advice'),tr('bankroll.advice.general',ADVICE_GENERAL));
    flag(n(target,'interest-figure'),'hidden',true);txt(n(target,'interest-figure'),'');
    flag(bar,'hidden',true);txt(n(target,'interest-streak'),'');
    const idle=n(target,'mood');flag(idle,'hidden',true);txt(idle,'');attr(idle,'data-mood','');
    return;
   }
   flag(section,'hidden',false);
   if(q.compound){
    const amount=q.pending?tr('bankroll.advice.billAmount','Interest on this bill: {paid}',{paid:cents(q.paidCents)}):tr('bankroll.advice.estimatedAmount','Estimated cashout interest: {paid}',{paid:cents(q.paidCents)});
    const note=q.green?tr('bankroll.advice.green','Green Deck does not pay interest.'):q.enabled===false?tr('bankroll.advice.off','Interest is off under the current game rules.'):tr('uiC.compound.payoutHint','Simple Interest, its cap, streaks and doubling are off while this Joker is owned.');
    txt(n(target,'interest-advice'),amount+'. '+note);
    flag(n(target,'interest-figure'),'hidden',true);txt(n(target,'interest-figure'),'');
    flag(bar,'hidden',true);txt(n(target,'interest-streak'),'');
    const mood=n(target,'mood');flag(mood,'hidden',true);txt(mood,'');attr(mood,'data-mood','');return;
   }
   const paid=cents(q.paidCents),shown=q.capCents!==null;
   const amount=q.pending?tr('bankroll.advice.billAmount','Interest on this bill: {paid}',{paid}):tr('bankroll.advice.estimatedAmount','Estimated cashout interest: {paid}',{paid});
   const rental=q.rentalCost?tr('bankroll.advice.rental',' (after {cost} Rental)',{cost:'$'+q.rentalCost}):'';
   const text=q.green?tr('bankroll.advice.green','Green Deck does not pay interest.'):q.enabled===false?tr('bankroll.advice.off','Interest is off under the current game rules.'):
    q.unreachable?tr('bankroll.advice.unreachable','No reachable cap target can be shown for this Bank.'):q.target===null?tr('bankroll.advice.noTarget','This bill has no saved cap target.'):
    tr('bankroll.advice.keeping','Keeping ${target} in your Bank{rental} reaches this cap. Save toward it if it fits your run.',{target:String(q.target),rental});
   txt(n(target,'interest-advice'),tr('bankroll.advice.sentence','{amount}. Fictional Money only. Interest is a game bonus for keeping money in your Bank. {text}',{amount,text}));
   txt(n(target,'interest-figure'),shown?tr('bankroll.advice.figure','{paid} of {cap} interest cap',{paid,cap:cents(q.capCents)}):'');
   flag(n(target,'interest-figure'),'hidden',!shown);
   flag(bar,'hidden',!shown);
   if(shown){
    attr(bar,'aria-valuenow',String(q.progress));attr(bar,'aria-valuetext',tr('bankroll.advice.progressAria','{paid} earned toward a {cap} interest cap',{paid,cap:cents(q.capCents)}));
    const fill=n(target,'interest-fill'),width=q.progress+'%';
    if(fill&&fill.dataset.fill!==width){fill.dataset.fill=width;fill.style?.setProperty('--bankroll-interest-fill',width);}
   }
   const nextCap=q.nextCapCents!==null&&q.nextCapCents!==undefined?cents(String(q.nextCapCents)):null,nextTarget=q.nextTarget!==null&&q.nextTarget!==undefined?String(q.nextTarget):null;
   txt(n(target,'interest-streak'),q.tier>=3?(nextCap&&nextTarget?tr('bankroll.advice.streak','{streak} of 5 capped cashouts in a row · next cap {next} at {target}+ in the Bank. A cashout below the cap resets the streak.',{streak:String(q.streak),next:nextCap,target:nextTarget.startsWith('$')?nextTarget:'$'+nextTarget}):tr('bankroll.advice.streakLegacy','{streak} of 5 committed max-interest payouts in a row · {bumps} cap {boostWord}. Five raise the next cap by 10%, not the payout at low balances.',{streak:String(q.streak),bumps:String(q.bumps),boostWord:q.bumps===1?tr('bankroll.advice.boostOne','boost'):tr('bankroll.advice.boostMany','boosts')})):'');
   const mood=n(target,'mood');flag(mood,'hidden',q.tier<4);
   if(q.tier>=4){const [tone,label]=q.bank<10?['calm',tr('bankroll.mood.calm','Calm · here with you')]:q.bank<25?['cheery',tr('bankroll.mood.cheery','Cheery · leaf up')]:q.bank<75?['bright',tr('bankroll.mood.bright','Bright · happy little hops')]:['beaming',tr('bankroll.mood.beaming','Beaming · big leafy grin')];
    attr(mood,'data-mood',tone);txt(mood,tr('bankroll.mood.prefix','Bankroll’s mood: {label}',{label}));
   }else{attr(mood,'data-mood','');txt(mood,'');}
  }
  function clearQuip(target){flag(n(target,'quip'),'hidden',true);}
  // v19-27·a: the spoken line is part of the mounted Bankroll, not a tip, so
  // it no longer depends on the automatic-tips setting.
  const quipAllowed=(target,d)=>!!target&&!target.hidden&&d.bankAllowed===true&&!!d.run&&d.ownerGood===true&&
   d.visible===true&&!pending&&!uncertain&&!d.uncertain&&!fxSuspended;
  function paintQuip(target,d){
   // Banter is neither an estimate nor a perk. It uses the original foreground
   // pulse at every level, including Lv1, with no build or save authority.
   if(!quipAllowed(target,d)){clearQuip(target);return;}
   const at=host.monotonic();if(!Number.isFinite(at)||at<0)return;
   let el=n(target,'quip');
   if(!el){el=target.ownerDocument.createElement('p');el.setAttribute('data-bankroll-quip','');el.setAttribute('aria-live','off');target.append(el);}
   txt(el,quips[Math.floor(at/QUIP_MS)%quips.length]);flag(el,'hidden',false);
  }
  function paint(d,v){
   const target=host.bank(),visible=!!v&&d.bankAllowed===true&&target&&!target.hidden;
   if(bank!==target){stopMotion();clearPerks(bank);clearQuip(bank);bank=target;}
   if(!visible){clearCancel();clearUpgrade();stopMotion();opened=false;if(mounted.has(target)){clearPerks(target);clearShiny(target);}paintQuip(target,d);return;}
   if(!mounted.has(target)){
    const quip=n(target,'quip');
    // Unlock the project UI above the existing line without moving its Text.
    if(quip)quip.insertAdjacentHTML('beforebegin',markup());else target.insertAdjacentHTML('beforeend',markup());
    mounted.add(target);
   }
   paintStatic(target);
   paintQuip(target,d);
   target.classList.toggle('bankroll-mounted',true);
   flag(n(target,'pet'),'hidden',false);
   for(const id of perkClasses)target.classList.toggle('bankroll-'+id,v.completed.includes(id)&&(!['glow','animation'].includes(id)||d.effects===true));
   paintTiers(target,d,v);
   // Blue/white/green Bank backdrop; the Colour project level makes it stronger.
   attr(target,'data-bankroll-colour',String(completedTier(v,'colours')));
   if(!d.visible||!d.run||d.ownerGood===false||!d.motion||!d.effects||!v.completed.includes('animation'))stopMotion();
   const advice=readAdvice(d,v);
   paintInterest(target,d,v.completed.includes('interest')&&(v.levels.interest<2||typeof host.interestAdvice!=='function'));
   paintAdvice(target,advice,((d.level??d.profile?.progression?.level??0)>=3));
   const active=v.active,due=active?.remainingMs===0,paused=uncertain||d.uncertain===true;
   const status=active?tr('bankroll.status.building','Building {project} · Lv {level} · {time} remaining',{project:projectName(active.project),level:String(active.level),time:remaining(active.remainingMs)})+(due?tr('bankroll.status.awaiting',' · awaiting save confirmation'):''):'';
   txt(n(target,'status'),paused?status+(status?' · ':'')+tr('bankroll.status.paused','Saving paused. Reload safely.'):status);
   // A real construction site: hammer and plank hit every 20 seconds while a
   // build runs. Audio keeps its own gesture/mute/hidden guards.
   const nowAt=host.monotonic();
   // Every 10 seconds the Bank has a 20% chance to sparkle for a moment.
   // Presentation only: no save, no reward, no state change.
   if(nowAt-shinyAt>=10000){
    shinyAt=nowAt;
    if(d.effects===true&&!paused&&nowAt>=shinyUntil&&Math.random()<0.2){
     shinyUntil=nowAt+30000;
     target.classList.add('bankroll-shiny');
     if(shinyTimer!==null)clearTimeout(shinyTimer);
     shinyTimer=globalThis.setTimeout(()=>{shinyTimer=null;try{target.classList.remove('bankroll-shiny');}catch(_){}},30000);
    }
   }
   if(!active)buildSoundAt=-Infinity;
   else{
    const jobKey=active.project+'|'+active.level;
    if(jobKey!==buildSoundJob){buildSoundJob=jobKey;buildSoundAt=-Infinity;}
    if(!paused&&d.effects===true&&nowAt-buildSoundAt>=20000){buildSoundAt=nowAt;try{globalThis.BOAudio?.sfx('build',{intensity:.7});}catch(_){}}
   }
   const writable=canBuild(d,scope(d)),disabled=!!active||!!pending||paused||!writable;
   const materials=opened?host.materials?.():null;
   for(const id of ids){
    const el=projectButton(target,id),level=v.levels[id],next=v.nextLevels[id];
    const nameEl=el?.querySelector?.('[data-bankroll-project-label]');if(nameEl)txt(nameEl,projectName(id));
    const price=buildPrice(id,next),priced=price&&materials?.ok===true;
    const afford=priced&&globalThis.BOBankrollMaterials.canAfford(materials.state,price);
    flag(el,'disabled',disabled||next===null||!afford);
    if(el&&el.dataset.bankrollBuilt!==String(level>0))el.dataset.bankrollBuilt=String(level>0);
    txt(n(target,'current-'+id),tr('bankroll.project.current','Current Lv {level}',{level:String(level)}));
    txt(n(target,'next-'+id),next===null?'MAX':active?.project===id?tr('bankroll.project.building','Building Lv {level}',{level:String(active.level)}):
     (level?tr('bankroll.project.upgrade','Upgrade to Lv {level}',{level:String(next)}):tr('bankroll.project.build','Build Lv {level}',{level:String(next)}))+' · '+remaining(model.durationMs(id,next),false)+(price?' · '+priceLabel(price):'')+
     (!opened?'':!priced?tr('bankroll.project.materialsUnavailable',' (materials unavailable)'):afford?'':tr('bankroll.project.notEnough',' (not enough materials)')));
   }
   paintCancel(target,d,v,!!pending||paused||!writable);
   paintUpgrade(target,d,v,disabled);
   const check=n(target,'check');flag(check,'hidden',!due||waiting!==v.job||paused);flag(check,'disabled',!writable||!!pending);
   txt(n(target,'menu-status'),paused?tr('bankroll.menu.paused','Saving is paused. Reload safely.'):pending?tr('bankroll.menu.confirming','Confirming with the save…'):feedback||(!writable?tr('bankroll.menu.controlsPaused','Build controls are paused for this view.'):''));
   flag(n(target,'builds'),'hidden',!opened);attr(n(target,'toggle'),'aria-expanded',String(opened));
  }
  function render(){
   const d=host.get(),v=inspect(d);paint(d,v);
   if(!d.visible){stopInterval();stopMotion();pending?.abort();return;}
   if(v&&(v.active||d.bankAllowed&&bank&&!bank.hidden)||quipAllowed(bank,d)){if(interval===null)interval=host.every(pulse);}
   else stopInterval();
  }
  async function send(d,v,command,control){
   const initial=scope(d);
   if(pending||uncertain||d.uncertain)return false;
   const busy=!canBuild(d,initial);
   if(busy&&(command.kind==='complete'||d.visible!==true||d.ownerGood===false||!ownerBound(initial)||!same(initial,binding)))return false;
   const ctl=new AbortController();pending=ctl;feedback='';paint(d,v);
   const current=()=>{const live=host.get();return !ctl.signal.aborted&&same(initial,scope(live))&&live.visible===true&&live.ownerGood!==false;};
   let ack;
   try{
    // Another save is finishing (about 0.1 s). Keep this one tap and send it
    // once, only if the same Bank, slot, run and build record are still there.
    // Price, owner and locks are checked again by the command itself.
    if(busy){
     const end=host.monotonic()+TAP_WAIT_MS;let live;
     do{await new Promise(done=>setTimeout(done,20));live=host.get();}while(current()&&!canBuild(live,initial)&&host.monotonic()<end);
     const seen=current()&&canBuild(live,initial)&&!uncertain&&!live.uncertain?inspect(live):null;
     if(!seen||seen.revision!==v.revision||seen.job!==v.job||seen.expectedVersion!==v.expectedVersion)throw Error('The Bank tap could not reach a ready save.');
    }
    ack=await host.command(Object.freeze(command),ctl.signal,control);
    if(ack?.committed!==true&&current()){
     if(command.kind==='complete')waiting=v.job;
     else feedback=command.kind==='cancel'?tr('bankroll.feedback.cancelFailed','Build was not canceled. Check the save and try again.'):ack?.reason==='materials'?tr('bankroll.feedback.materials','Not enough materials for that build.'):tr('bankroll.feedback.startFailed','Build was not started. Check the save and try again.');
    }
   }catch(error){
    if(sameOwner(initial,scope(host.get()))&&(error?.attempted===true||error?.reloadRequired===true))uncertain=true;
    else if(current()){
     if(command.kind==='complete')waiting=v.job;
     else feedback=command.kind==='cancel'?tr('bankroll.feedback.cancelError','Could not cancel the build safely. Try again when the save is ready.'):tr('bankroll.feedback.startError','Could not start the build safely. Try again when the save is ready.');
    }
   }finally{if(pending===ctl)pending=null;render();}
   if(ack?.committed!==true||!current())return false;
   if(command.kind==='complete'&&ack.completed===v.active.project){
    const confirmed=getView(host.get(),0);
    if(confirmed?.eligible&&confirmed.revision===v.revision+1&&confirmed.levels[ack.completed]===v.active.level)
     host.notify(tr('bankroll.notify.complete','Build Complete — {project}',{project:projectName(ack.completed)}));
   }
   return true;
  }
  function pulse(){
   const d=host.get(),v=inspect(d);paint(d,v);
   if(!d.visible||!v?.active&&!(v&&d.bankAllowed&&bank&&!bank.hidden)&&!quipAllowed(bank,d)){stopInterval();return false;}
   if(v?.active?.remainingMs!==0||waiting===v.job)return false;
   return send(d,v,{kind:'complete',...expected(v),expectedJob:v.job});
  }
  function resume(){fxSuspended=false;waiting=null;feedback='';render();return pulse();}
  function click(event){
   if(event?.isTrusted!==true)return false;
   const d=host.get(),v=inspect(d);if(!v?.eligible||!d.visible||!d.bankAllowed||!bank||bank.hidden||host.bank()!==bank)return false;
   const el=event.target?.closest?.('button');
   if(el&&el===n(bank,'toggle')){opened=!opened;if(opened){waiting=null;feedback='';}else clearUpgrade();return opened?pulse():(paint(d,v),true);}
   if(!opened||!el||el.disabled)return false;
   if(el===cancelControl?.el){
    const record=cancelControl;
    if(!el.isConnected||n(bank,'cancel')!==el||record.bank!==bank||!same(record.scope,scope(d))||!v.active||record.job!==v.job||record.revision!==v.revision||record.version!==v.expectedVersion)return false;
    return send(d,v,{kind:'cancel',...expected(v),expectedJob:record.job},el);
   }
   if(el===n(bank,'check')){waiting=null;return pulse();}
   if(upgrade&&(el===upgrade.no||el===upgrade.yes)){
    const u=upgrade,go=el===u.yes;
    if(!same(u.scope,scope(d))||u.bank!==bank||u.revision!==v.revision||v.active||!needsNotice(v,u.id)||v.nextLevels[u.id]===null){clearUpgrade();return false;}
    clearUpgrade();
    if(!go){projectButton(bank,u.id)?.focus?.({preventScroll:true});paint(d,v);return true;}
    return send(d,v,{kind:'start',project:u.id,...expected(v),confirmUpgrade:true});
   }
   const id=el.dataset.bankrollStart;
   if(!ids.includes(id)||el!==projectButton(bank,id)||v.active||v.nextLevels[id]===null)return false;
   if(needsNotice(v,id))return askUpgrade(d,v,id);
   clearUpgrade();return send(d,v,{kind:'start',project:id,...expected(v)});
  }
  function key(event){
   if(event?.isTrusted!==true||event.key!=='Escape'||!opened||!bank||!(event.target?.closest?.(selector('pet'))===n(bank,'pet')||event.target?.closest?.(selector('builds'))===n(bank,'builds')))return;
   event.preventDefault();opened=false;render();n(bank,'toggle')?.focus();
  }
  // Only private source adapters capture and confirm. No balance baseline is
  // advanced by render, hydration, recovery, or unrelated metadata.
  function shown(d){const target=host.bank();return !fxSuspended&&d.visible&&d.bankAllowed&&target&&target.isConnected!==false&&!target.hidden&&n(target,'counter');}
  function capture(before){
   const d=host.get(),k=scope(d);
   if(!ownerBound(k)||!same(k,binding)||d.ownerGood===false||!shown(d)||!before||!k.run||k.run!==before._uiId||!Number.isFinite(before.money)||before.money!==d.run.money)return null;
   const v=getView(d,0);if(!v?.eligible)return null;
   // These tiers belong to the source preimage, not the active job or RUN mirror.
   const token={};tokens.set(token,{key:k,money:before.money,generation,sounds:completedTier(v,'sounds'),animation:completedTier(v,'animation')});return token;
  }
  function confirm(token,ack,source){
   const prior=token&&tokens.get(token);
   if(!prior||!['core','play','passive'].includes(source))return null;
   tokens.delete(token);
   if(ack?.committed!==true||receipts.has(ack))return null;
   receipts.add(ack);
   const d=host.get(),k=scope(d),money=ack.run?.money,v=getView(d,0);
   if(!v?.eligible||d.ownerGood===false||!shown(d)||!same(prior.key,k)||prior.generation!==generation||ack.run?._uiId!==k.run||!Number.isFinite(money)||money!==d.run.money)return null;
   const dir=Math.sign(money-prior.money);if(!dir)return null;
   // A newer committed delta supersedes an older deferred cue, even if the
   // balance later returns to the same numeric value or both channels are off.
   const serial=++cueSerial,sounds=Math.min(prior.sounds,completedTier(v,'sounds')),animation=Math.min(prior.animation,completedTier(v,'animation'));
   if(!(d.sound&&sounds)&&!(d.effects&&d.motion&&animation))return null;
   const plan=Object.freeze({sounds:!!(d.sound&&sounds)});plans.set(plan,{key:k,money,dir,source,generation,serial,sounds,animation});return plan;
  }
  function present(plan){
   const fx=plan&&plans.get(plan);if(!fx)return false;
   plans.delete(plan);
   const d=host.get(),v=getView(d,0),count=shown(d);
   if(!v?.eligible||d.ownerGood===false||!count||!same(fx.key,scope(d))||fx.generation!==generation||fx.serial!==cueSerial||d.run.money!==fx.money)return false;
   const sound=plan.sounds&&d.sound&&completedTier(v,'sounds')>=fx.sounds,motion=d.motion&&d.effects&&fx.animation>0&&completedTier(v,'animation')>=fx.animation;
   if(!sound&&!motion)return false;
   if(fx.source==='passive'){
    const at=host.monotonic();if(at-passiveAt<650)return false;passiveAt=at;
   }
   if(sound){if(fx.sounds===1)host.money(fx.dir,fx.money);else host.money(fx.dir,fx.money,fx.sounds);}
   stopMotion();
   if(motion)cancelMotion=fx.animation===1?host.animate(count,fx.dir):host.animate(count,fx.dir,fx.animation);
   return true;
  }
  return Object.freeze({render,suspend,resume,click,key,capture,confirm,present});
 }
 return Object.freeze({create});
});
