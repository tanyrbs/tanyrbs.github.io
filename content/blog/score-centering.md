---
title: "[待整理]Score Centering：异步 RL 中的 score 漂移"
date: 2026-12-13T23:10:00+08:00
lastmod: 2026-12-13T23:10:00+08:00
draft: false
isCJKLanguage: true
slug: "score-centering"
articleStyle: "lecture"
lectureSeries: "强化学习"
lectureNumber: 4
subtitle: "从 score function 到 trainer–generator mismatch 的 baseline 漂移"
description: "从 score function 出发，梳理同步与异步训练的推训不一致、重要性采样下的 baseline 漂移，以及 score centering 如何把漂移修回来。"
summary: "score 是 log 概率对参数的梯度；把它搬到 μ 上采样时，减掉的 baseline 不再无偏，漂移的方向正好是 μ−p_θ。这份笔记按「是什么、怎么漂、怎么修」串一遍。"
categories: ["强化学习"]
tags: ["强化学习", "Score Function", "异步训练", "重要性采样"]
---

{{< lecture-box kind="summary" title="整理说明" >}}

这份笔记按「score 是什么 → 什么时候会漂 → score centering 怎么修」三段记。原稿里的三类标记做了统一：

- `【1】`、`【2】` 是引用位置，改成上标，指向文末「参考」。
- `【待优化】`、`【待理解】` 是从网上看到、但还没消化的部分，用琥珀色提示框或浅色标签单独标出，不混进推导。
- 原稿的三张截图已转写成公式；符号统一为 $\mu$（采样/旧策略）、$p_\theta$（训练策略）、$z_\theta$（logit）、$\psi_\theta(h,a)$（score），论文里的 $\pi_\theta$ 即本文的 $p_\theta$。

{{< /lecture-box >}}

## 1. 什么是 score

{{< lecture-box kind="definition" title="定义 · score function" >}}

在训练中，我们记

$$
\psi_\theta(a) := \nabla_\theta \log p_\theta(a),
$$

为 score：它是策略函数的对数概率对参数的梯度，也就是某个被 sample 出来的 action 的 log prob 对模型参数的梯度。

{{< /lecture-box >}}

我们通过 score，可以把概率分布期望的梯度，转化为可以通过采样计算的梯度估计<sup class="cite-ref"><a href="#ref-1">[1]</a></sup>：

$$
\nabla_\theta \mathbb{E}_{a\sim p_\theta}\left[f(a)\right]
= \sum_{a} f(a)\, \nabla_\theta p_\theta(a)
= \mathbb{E}_{a\sim p_\theta}\left[f(a)\, \psi_\theta(a)\right].
$$

### 1.1 提高或降低这个 action 的 prob，参数该往哪走

score 的式子里，$a$ 是已经采样出来的动作，但参数 $\theta$ 是变化的，此时（$a$ 固定）

$$
s_\theta(a) = \nabla_\theta f(\theta) = \nabla_\theta \log p_\theta(a),
$$

相当于 $f(x)=x^2$。对 $f(\theta)$ 求偏导，相当于在 $f(\theta)$ 这个向量场中，找到往哪个方向走的高度上升最快。

放进 logit 里看会更清楚。记 $z_\theta(a)$ 为动作 $a$ 的 logit，$p_\theta(a)=\mathrm{softmax}\left(z_\theta(a)\right)$：

$$
\begin{aligned}
\psi_\theta(a) &= \nabla_\theta \log p_\theta(a) \\
&= \nabla_\theta \left( \log \frac{e^{z_\theta(a)}}{\sum_{v} e^{z_\theta(v)}} \right) \\
&= \nabla_\theta z_\theta(a) - \nabla_\theta \log \sum_{v} e^{z_\theta(v)} \\
&= \nabla_\theta z_\theta(a) - \sum_{v} p_\theta(v)\, \nabla_\theta z_\theta(v) \\
&= \nabla_\theta z_\theta(a) - \mathbb{E}_{v\sim p_\theta}\left[\nabla_\theta z_\theta(v)\right].
\end{aligned}
$$

也就是说：抬高 $a$ 自己的 logit，再按 $p_\theta$ 平均，把「所有 logit 一起被抬高」的那一份压掉。

## 2. 异步训练的推训不一致

通过 score，我们可以把优化目标的求导记为

$$
\nabla_\theta J(\theta)
= \nabla_\theta \mathbb{E}_{a\sim p_\theta}\left[R(a)\right]
= \sum_{a} p_\theta(a)\, R(a)\, \nabla_\theta \log p_\theta(a)
= \mathbb{E}_{a\sim p_\theta}\left[R(a)\, \psi_\theta(a)\right].
$$

在同步推理训练的场景中，采用和训练用的样本，其策略 $\theta$ 是一样的；但是在异步场景中，由于长尾效应和推理训练引擎不一致，导致采样时的策略和训练的策略有些偏移。两者的解决方法往往不一样，这里我们暂时只讨论第一种。

为了对齐论文<sup class="cite-ref"><a href="#ref-2">[2]</a></sup>，我们换一种记法：记 $\mu$ 为旧策略（采样策略），$\psi_\theta(h,a)=\nabla_\theta \log p_\theta(a\mid h)$ 为 score，优化目标保持不变。

### 2.1 同步场景

我们往往会将上式转化为

$$
\nabla_\theta J(\theta) = \nabla_\theta \mathbb{E}_{a\sim p_\theta}\left[R(a)\log p_\theta(a)\right],
$$

然后可以通过采样来计算其梯度（这里只对 $\log$ 里的 $\theta$ 求导，采样分布不参与求导）。

### 2.2 异步场景

在异步场景下，上式依然成立；但我们如果又一次把它转换为 $\nabla_\theta \mathbb{E}_{a\sim p_\theta}\left[R(a)\log p_\theta(a)\right]$，因为在 $p_\theta$ 中采样成本很大，并不想这样计算，于是通过乘以重要性采样系数来规避：

$$
\nabla_\theta J(\theta)
= \sum_{a} p_\theta(a)\, R(a)\, \nabla_\theta \log p_\theta(a)
= \sum_{a} \mu(a)\, \rho(a)\, R(a)\, \psi_\theta(a)
= \mathbb{E}_{a\sim \mu}\left[\rho(a)\, R(a)\, \psi_\theta(a)\right],
\qquad \rho(a) = \frac{p_\theta(a)}{\mu(a)}.
$$

把期望转换到更熟悉的采样策略 $\mu$ 上之后，论文里的推导链是这么走的：

$$
\begin{aligned}
\nabla_\theta J(\theta) &= \nabla_\theta \mathbb{E}_{a\sim \pi_\theta}\left[R(a)\right] \\
&= \sum_{a} R(a)\, \nabla_\theta \pi_\theta(a) \\
&= \mathbb{E}_{a\sim \pi_\theta}\left[R(a)\, \psi_\theta(a)\right] \\
&= \mathbb{E}_{a\sim \mu}\left[\rho(a)\, R(a)\, \psi_\theta(a)\right] \\
&= \mathbb{E}_{a\sim \mu}\left[\rho(a)\, \left(R(a) - B(h)\right)\, \psi_\theta(a)\right] \\
&= \mathbb{E}_{a\sim \mu}\left[A^{\mu}(h,a)\, \rho(a)\, \psi_\theta(a)\right] \\
&= \nabla_\theta J(\theta).
\end{aligned}
$$

倒数第二行到最后一行的等号不是白给的：减掉的 baseline 会不会带来偏差，正是下一节的内容。

## 3. baseline 漂移

重要性采样（IS）往往有高方差、梯度波动大的问题，我们重新考虑目标 $\nabla_\theta J(\theta)=\mathbb{E}_{a\sim p_\theta}\left[R(a)\psi_\theta(a)\right]$。通常来说，我们以 $A(a)$ 代替 $R(a)$，即 $A(a)=R(a)-B$，于是

$$
\begin{aligned}
\nabla_\theta J(\theta)
&= \mathbb{E}_{a\sim p_\theta}\left[A(a)\, \psi_\theta(a)\right] \\
&= \mathbb{E}_{a\sim p_\theta}\left[R(a)\, \psi_\theta(a)\right] - B\, \mathbb{E}_{a\sim p_\theta}\left[\psi_\theta(a)\right].
\end{aligned}
$$

前一项可以利用重要性采样解决；后一项为了保证不引入偏差，需要让它为零，即 $\mathbb{E}_{p_\theta}\left[\psi_\theta\right]=0$，其中 $\psi_\theta=\nabla_\theta \log p_\theta(a)$。

$$
\mathbb{E}_{\mu}\left[(R-b)\, \psi_\theta\right] = \mathbb{E}_{\mu}\left[R\, \psi_\theta\right] - b\, \mathbb{E}_{\mu}\left[\psi_\theta\right].
$$

- **on-policy**：$\mathbb{E}_{\pi}\left[\psi_\theta\right]=\nabla_\theta\sum_{a}\pi_\theta(a)=0$，所以 $b$ 随便减。
- **off-policy**：$\mathbb{E}_{\mu}\left[\psi_\theta\right]\neq 0$，于是 $b$ 变成了一个漂移项（baseline-induced drift）。

### 3.1 为什么 on-policy 下 score 的期望为零

沿用上面的展开，对其求期望：

$$
\begin{aligned}
\mathbb{E}_{a\sim p_\theta}\left[\psi_\theta(a)\right]
&= \mathbb{E}_{a\sim p_\theta}\left[\nabla_\theta z_\theta(a)\right] - \mathbb{E}_{v\sim p_\theta}\left[\nabla_\theta z_\theta(v)\right] \\
&= 0,
\end{aligned}
$$

两者相等。在异步情况下，采样来自 $\mu$：

$$
\begin{aligned}
\mathbb{E}_{a\sim \mu}\left[\psi_\theta(a)\right]
&= \mathbb{E}_{a\sim \mu}\left[\nabla_\theta z_\theta(a)\right] - \mathbb{E}_{v\sim p_\theta}\left[\nabla_\theta z_\theta(v)\right] \\
&\neq 0,
\end{aligned}
$$

两项不再相等。

## 4. 漂移造成了什么

漂移会导致对优化函数的期望产生偏差。我们之前做了什么：为了降低训练的方差，将 $R(a)$ 转换为 $A(a)=R(a)-B$；此时多了 $B$ 这一项，而这一项不为 $0$，导致偏离了原本正常的梯度，偏离大小由 $B$ 这一项决定。单看 $B$ 这一项：

$$
\nabla_{z}\log p_\theta(a) = e_a - p_\theta,
\qquad
\mathbb{E}_{\mu}\left[\nabla_{z}\log p_\theta(a)\right] = \mu - p_\theta,
$$

具体含义为：

1. 如果旧策略大于新策略，这项为正，减去这一项让梯度变小，这个方向性会让参数更新偏向旧策略。
2. **策略被锚在 $\mu$ 上**：更新里混进了一个持续指向旧策略的力，收敛点不再是奖励最优，而是「奖励与贴近 $\mu$」的折中。
3. <span class="pending-tag">待理解</span> 原稿此处留空，等想清楚再补。

{{< lecture-box kind="remark" title="待优化 · 摘自知乎解读（尚未消化）" >}}

把「对所有 reward 或 advantage 同时加一个和 action 无关的常数 $c$」放到 trainer–generator mismatch 以后，它会额外产生：

$$
\Delta g_z = c\, \mathbb{E}_{a\sim q_\phi}\left[\nabla_z \log p_\theta(a)\right] = c\,(q_\phi - p_\theta).
$$

如果 $c>0$，这条 gradient 做的事情非常直接：**把当前 trainer $p_\theta$ 往旧 generator $q_\phi$ 的 distribution 拉。**

这个方向还可以换一个角度来看。假如我们真的拿旧 generator 的 sample 去最大化当前 trainer 的 log likelihood，$\mathbb{E}_{a\sim q_\phi}\left[\log p_\theta(a)\right]$，它在 logit space 里的梯度恰好就是 $q_\phi - p_\theta$。换句话说

$$
q_\phi - p_\theta = -\nabla_z D_{\mathrm{KL}}\left(q_\phi \,\|\, p_\theta\right).
$$

所以每减一份 baseline，就多推一份 $\mu - p_\theta$：on-policy 时它是零，off-policy 时不是。

{{< /lecture-box >}}

## 5. score centering 做了什么

score centering 可以保证在异步条件下，把 score 的期望产生的漂移去掉。具体是：因为采样在 $\mu$ 下，但是我们减掉的中心却是当前 trainer 的 $p_\theta$，由此产生的不一致；为了更正这一点，我们同样用真正采样这些动作的策略 $\mu$，来作为减去的中心。

记 $g_\theta(a)=\nabla_\theta z_\theta(a)$，标准 score 是 $s_\theta(a)=g_\theta(a)-\mathbb{E}_{v\sim p_\theta}\left[g_\theta(v)\right]$，换掉中心之后：

$$
\tilde{s}_{\theta,\phi}(a) = g_\theta(a) - \mathbb{E}_{v\sim q_\phi}\left[g_\theta(v)\right].
$$

这么换之后 $\mathbb{E}_{q_\phi}\left[\tilde{s}_{\theta,\phi}\right]=0$，减 baseline 时那条指向旧策略的 $\mu - p_\theta$ 就不再被推出来了。

{{< lecture-box kind="remark" title="待优化 · 还没想通 / 待核对" >}}

- 论文截图把中心写成 $\mathbb{E}_{v\sim p_\theta}\left[J_\theta(v)\right]$，本文记成 $g_\theta=\nabla_\theta z_\theta$，两者应当是同一个东西，但符号还需要和原文再核一遍。
- 换中心之后 $\mathbb{E}_{q_\phi}\left[\tilde{s}_{\theta,\phi}\right]=0$ 是显然的；但它和重要性系数 $\rho$ 一起用时，$\mathbb{E}_{\mu}\left[\rho\, A\, \tilde{s}_{\theta,\phi}\right]$ 是否仍然等于 $\nabla_\theta J$、中间差的是哪一项，还没有推。
- $q_\phi$ 与本文的 $\mu$ 是否完全同义（旧 generator 与采样策略），待核。

{{< /lecture-box >}}

## 参考

1. <span id="ref-1"></span>知乎：[你能找到的最白话的 Score Function Centering 解读，从 Score Function 理解异步 RL 中的 Trainer-Generator Mismatch（纯手写）](https://zhuanlan.zhihu.com/p/2091906093547111412)
2. <span id="ref-2"></span>arXiv：[Score Centering Stabilizes Off-policy Reinforcement Learning](https://arxiv.org/abs/2609.20807)
